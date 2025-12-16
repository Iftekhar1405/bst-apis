import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { ConvertedTo, Lead, LeadSource, LeadStage, LeadStatus, LeadType } from './schemas/lead.schema';
import { RawResult } from './schemas/raw-results.schema';
import { FrontEndURL, WebsiteURL } from '../../common/constants/url';
import { AccountService } from '../auth/accounts.service';
import { AccountDocument, AccountStatus, AccountType, BstRoles, AccountDbName } from '../schema/account.schema';
import { Activity, ActivityType } from './schemas/activity.schema';
import { Followup, FollowupType } from './schemas/followup.schema';
import { Note } from './schemas/note.schema';
import { LeadAssignment } from './schemas/lead-assignment.schema';
import { MongoTxnService } from '../../shared/mongo-txn.service';
import * as xlsx from 'xlsx';
import { UpdateLeadDto } from './dto/lead.dto';
import { createHash } from 'crypto';
import { Buffer } from 'buffer';
import { FacebookWebhookDto } from '../facebook/dto/webhook.dto';
import { FacebookService } from '../facebook/facebook.service';
import { WebsiteDto } from './dto/website.dto';

@Injectable()
export class LeadService {
    constructor(
        @InjectModel(Lead.name) private leadModel: Model<Lead>,
        @InjectModel(RawResult.name) private rawResultModel: Model<RawResult>,
        @InjectModel(Activity.name) private activityModel: Model<Activity>,
        @InjectModel(Followup.name) private followupModel: Model<Followup>,
        @InjectModel(Note.name) private noteModel: Model<Note>,
        @InjectModel(LeadAssignment.name) private leadAssignmentModel: Model<LeadAssignment>,
        @Inject(MongoTxnService) private mongoTxnService: MongoTxnService,
        @Inject(forwardRef(() => AccountService)) private accountService: AccountService,
        @Inject(forwardRef(() => FacebookService)) private facebookService: FacebookService,
    ) { }

    private extractEssentialLeadData(payload: any): any {
        if (payload.mappedFields) {
            return {
                mappedFields: payload.mappedFields,
                fieldData: payload.originalData?.field_data || []
            };
        }

        const change = payload?.entry?.[0]?.changes?.[0]?.value;
        if (change?.field_data) {
            return {
                fieldData: change.field_data
            };
        }

        return payload;
    }

    private createPayloadHash(payload: any): string {
        const essentialData = this.extractEssentialLeadData(payload);

        const sortObject = (obj: any): any => {
            if (obj === null || obj === undefined) return obj;
            if (typeof obj !== 'object') return obj;
            if (Array.isArray(obj)) return obj.map(sortObject);

            return Object.keys(obj)
                .sort()
                .reduce((result, key) => {
                    result[key] = sortObject(obj[key]);
                    return result;
                }, {} as any);
        };

        const sortedPayload = sortObject(essentialData);
        const payloadString = JSON.stringify(sortedPayload);
        return createHash('sha256').update(payloadString).digest('hex');
    }

    // Lead Assignment Methods
    async getAssignedSalesperson(source: LeadSource, session?: ClientSession): Promise<Types.ObjectId | null> {
        const assignment = await this.leadAssignmentModel.findOne({ source }).session(session || null).exec();

        if (!assignment || !assignment.assignedSalespeople || assignment.assignedSalespeople.length === 0) {
            return null;
        }

        const salespeople = assignment.assignedSalespeople;

        if (salespeople.length === 1) {
            return salespeople[0];
        }

        // Multiple salespeople - use strategy
        if (assignment.assignmentStrategy === 'round-robin') {
            const index = assignment.lastAssignedIndex % salespeople.length;
            const assignedTo = salespeople[index];

            // Update last assigned index
            assignment.lastAssignedIndex = index + 1;
            await assignment.save({ session });

            return assignedTo;
        } else {
            // Random assignment
            const randomIndex = Math.floor(Math.random() * salespeople.length);
            return salespeople[randomIndex];
        }
    }


    async fbWebHook(payload: FacebookWebhookDto) {
        const leads = await this.facebookService.getLeadsFromWebhook(payload);
        for (const lead of leads) {
            await this.upsertLeadFromRaw(LeadSource.facebook, lead);
        }
    }


    async createLead(leadData: Partial<Lead>, performedBy?: Types.ObjectId): Promise<Lead> {
        const oldLead = await this.leadModel.findOne({ phoneNumber: leadData.phoneNumber }).lean();
        const account = await this.accountService.getAccountByContact(leadData.phoneNumber || '')

        let leadType = LeadType.Normal

        let assignment: any = { assignedSalespeople: leadData?.assignedTo || null }

        if (!assignment.assignedSalespeople) {
            assignment = await this.leadAssignmentModel.findOne({ source: leadData.firstSource }).lean(true)
            if (!assignment) {
                assignment = { assignedSalespeople: null }
            }
        }


        if (account) {
            if (account.accountType == AccountType.VENDOR) {
                leadType = LeadType.Vendor
            } else if (account.accountType == AccountType.CLIENT) {
                leadType = LeadType.Vendor_Client
            }
        }

        if (oldLead) {
            const updateData: Partial<Lead> = {
                ...leadData,
                status: LeadStatus.REOPENED,
                currentStage: LeadStage.REOPENED,
                leadType,
                firstSource: oldLead.firstSource,
                latestSources: [...(oldLead.latestSources || []), (leadData.firstSource || LeadSource.websit)],
                assignedTo: assignment?.assignedSalespeople || null
            };

            const savedLead = await this.leadModel
                .findByIdAndUpdate(oldLead._id, { $set: updateData }, { new: true })
                .lean();

            await this.activityModel.create({
                leadId: oldLead._id,
                activityType: ActivityType.LEAD_REOPENED,
                subject: 'Lead Reopened',
                description: `Lead reopened from ${leadData.firstSource || 'manual entry'}`,
                performedBy,
                prevStage: oldLead.currentStage || null,
                newStage: LeadStage.REOPENED,
            });

            return savedLead as Lead;
        } else {
            const newLead = new this.leadModel({
                ...leadData,
                status: LeadStatus.OPEN,
                currentStage: LeadStage.NEW,
                assignedTo: assignment.assignedSalespeople || null,
                leadType,
            });

            const savedLead = await newLead.save();

            await this.activityModel.create({
                leadId: savedLead._id,
                activityType: ActivityType.LEAD_CAPTURE,
                subject: 'Lead Created',
                description: `Lead created from ${leadData.firstSource || 'manual entry'}`,
                performedBy,
                prevStage: null,
                newStage: LeadStage.NEW,
            });

            return savedLead;
        }
    }


    async upsertLeadFromRaw(leadSource: string, payload: any) {

        const res = this.mongoTxnService.executeTransaction(this.leadModel.db, async (session) => {

            let phone: string | undefined;
            let email: string | undefined;
            let name: string | undefined;
            let externalId: string | undefined;
            let additionalData: Partial<Lead> = {};
            let facebookMetadata: any = null;

            if (leadSource === LeadSource.facebook) {
                // Extract Facebook metadata
                const change = payload?.originalData?.entry?.[0]?.changes?.[0]?.value;
                if (change) {
                    facebookMetadata = {
                        leadgenId: change.leadgen_id,
                        pageId: change.page_id,
                        formId: change?.form_id,
                        adId: change.ad_id,
                        adName: change.ad_name,
                        adsetId: change.adset_id,
                        adsetName: change.adset_name,
                        campaignId: change.campaign_id,
                        campaignName: change.campaign_name,
                    };

                    // Extract UTM parameters if present
                    const fieldData = change.field_data || [];
                    for (const field of fieldData) {
                        if (field.name === 'utm_source') facebookMetadata.utmSource = field.values?.[0];
                        if (field.name === 'utm_medium') facebookMetadata.utmMedium = field.values?.[0];
                        if (field.name === 'utm_campaign') facebookMetadata.utmCampaign = field.values?.[0];
                        if (field.name === 'utm_term') facebookMetadata.utmTerm = field.values?.[0];
                        if (field.name === 'utm_content') facebookMetadata.utmContent = field.values?.[0];
                    }
                }

                // Check if payload has mapped fields (new structure)
                if (payload.mappedFields) {
                    const mapped = payload.mappedFields;

                    // Extract core fields using mapped keys
                    name = mapped.name || mapped.fullName || mapped.full_name;
                    phone = mapped.phoneNumber || mapped.phone || mapped.phone_number;
                    email = mapped.email;
                    externalId = payload.originalData?.id || change?.leadgen_id;

                    if (phone && phone.startsWith('+')) {
                        phone = phone.slice(3);
                    }

                    // Map additional fields to Lead schema
                    if (mapped.alternateNo || mapped.alternate_number) {
                        additionalData.alternateNo = mapped.alternateNo || mapped.alternate_number;
                    }
                    if (mapped.whatsappNo || mapped.whatsapp_number) {
                        additionalData.whatsappNo = mapped.whatsappNo || mapped.whatsapp_number;
                    }
                    if (mapped.description || mapped.message) {
                        additionalData.description = mapped.description || mapped.message;
                    }
                    if (mapped.city || mapped.address) {
                        additionalData.address = {
                            city: mapped.city,
                            ...(mapped.address ? { full: mapped.address } : {})
                        };
                    }
                    if (mapped.product || mapped.productInterest) {
                        additionalData.productInterest = [{
                            product: mapped.product || mapped.productInterest,
                            quantity: mapped.quantity || 1
                        }];
                    }
                } else {
                    // Fallback to old structure for backward compatibility
                    if (change) {
                        externalId = change.leadgen_id;
                        const fieldData = change.field_data || [];

                        for (const field of fieldData) {
                            if (field.name === "full_name") name = field.values?.[0];
                            if (field.name === "phone_number") phone = field.values?.[0];
                            if (field.name === "email") email = field.values?.[0];
                        }
                    }
                }

                // Add Facebook metadata to additional data
                if (facebookMetadata) {
                    additionalData.facebookMetadata = facebookMetadata;
                }
            } else {
                phone = payload?.PHONE || payload?.SENDER_MOBILE;
                email = payload?.EMAIL || payload?.SENDER_EMAIL;
                name = payload?.FULL_NAME || payload?.SENDER_NAME;
                externalId = payload?.id || payload?.QUERY_ID;
            }

            if (!phone && !email) {
                throw new Error("No phone/email found in lead payload");
            }

            if (phone && phone.startsWith('+')) {
                phone = phone.slice(3);
            }

            const existingRawResult = await this.rawResultModel.findOne({
                externalId,
                leadSource: leadSource as LeadSource
            }).session(session).exec();

            if (existingRawResult) {
                const existingPayload = leadSource === LeadSource.facebook
                    ? existingRawResult.fbPayload
                    : existingRawResult.indiaMartPayload;

                const existingHash = this.createPayloadHash(existingPayload);
                const newHash = this.createPayloadHash(payload);

                if (existingHash === newHash) {
                    const existingLead = await this.leadModel.findById(existingRawResult.leadId).session(session).exec();
                    return existingLead;
                }
            }

            let lead = await this.leadModel.findOne({ phoneNumber: phone }).session(session).exec() as unknown as (Lead & { createdAt?: string });
            let isNewLead = false;

            if (!lead) {
                // Determine lead type based on existing account
                const account = await this.accountService.getAccountByContact(phone || '', session);
                let leadType = LeadType.Normal;

                if (account) {
                    if (account.accountType == AccountType.VENDOR) {
                        leadType = LeadType.Vendor;
                    } else if (account.accountType == AccountType.CLIENT) {
                        leadType = LeadType.Vendor_Client;
                    }
                }

                // Auto-assign based on source
                const assignedTo = await this.getAssignedSalesperson(leadSource as LeadSource, session);

                // New lead
                lead = new this.leadModel({
                    name,
                    phoneNumber: phone,
                    email,
                    firstSource: leadSource,
                    latestSources: [leadSource],
                    currentStage: LeadStage.NEW,
                    status: LeadStatus.OPEN,
                    leadType,
                    assignedTo,
                    ...additionalData,
                });
                isNewLead = true;
            } else {
                // Existing lead - handle based on status
                if (!lead.latestSources.includes(leadSource as LeadSource)) {
                    lead.latestSources.push(leadSource as LeadSource);
                }
                lead.isAutoUpdate = true;
                lead.lastContactDate = new Date();

                // Update additional fields if provided
                if (Object.keys(additionalData).length > 0) {
                    Object.assign(lead, additionalData);
                }

                if (lead.status === LeadStatus.OPEN) {
                    // Just add activity
                    await this.activityModel.create([{
                        leadId: lead._id,
                        activityType: ActivityType.LEAD_REOPENED,
                        subject: 'New Inquiry from Existing Lead',
                        description: `New inquiry received from ${leadSource}`,
                        prevStage: lead.currentStage,
                        newStage: lead.currentStage,
                    }], { session });
                } else if (lead.status === LeadStatus.CLOSED_LOST || lead.status === LeadStatus.LOST) {
                    // Auto reopen
                    lead.status = LeadStatus.REOPENED;
                    lead.currentStage = LeadStage.REOPENED;
                    await this.activityModel.create([{
                        leadId: lead._id,
                        activityType: ActivityType.LEAD_REOPENED,
                        subject: 'Lead Auto Reopened',
                        description: `Lead automatically reopened due to new inquiry from ${leadSource}`,
                        prevStage: LeadStage.LOST,
                        newStage: LeadStage.REOPENED,
                    }], { session });
                } else if (lead.status === LeadStatus.CLOSED_WON || lead.status === LeadStatus.CONVERTED) {
                    // Create new lead with linked_lead_id
                    const newLinkedLead = new this.leadModel({
                        name,
                        phoneNumber: phone,
                        email,
                        firstSource: leadSource,
                        latestSources: [leadSource],
                        currentStage: LeadStage.NEW,
                        status: LeadStatus.OPEN,
                        linkedLeadId: lead._id,
                        isRepeatLead: true,
                        ...additionalData,
                    });
                    const savedLinkedLead = await newLinkedLead.save({ session });

                    await this.activityModel.create([{
                        leadId: savedLinkedLead._id,
                        activityType: ActivityType.LEAD_REOPENED,
                        subject: 'Repeat Lead Created',
                        description: `Repeat lead created from converted lead. Original lead ID: ${lead._id}`,
                        prevStage: null,
                        newStage: LeadStage.NEW,
                    }], { session });

                    // Save raw result for new lead
                    const raw = new this.rawResultModel({
                        leadSource: leadSource as LeadSource,
                        leadId: savedLinkedLead._id,
                        externalId,
                        fbPayload: leadSource === LeadSource.facebook ? payload : null,
                        indiaMartPayload: leadSource === LeadSource.indiaMart ? payload : null,
                    });
                    await raw.save({ session });
                    savedLinkedLead.rawResultId = raw._id as string;
                    await savedLinkedLead.save({ session });

                    return savedLinkedLead;
                }
            }

            await lead.save({ session });

            if (existingRawResult && existingRawResult.leadId.toString() === lead?._id?.toString()) {
                existingRawResult.fbPayload = leadSource === LeadSource.facebook ? payload : existingRawResult.fbPayload;
                existingRawResult.indiaMartPayload = leadSource === LeadSource.indiaMart ? payload : existingRawResult.indiaMartPayload;
                await existingRawResult.save({ session });
                lead.rawResultId = existingRawResult._id as string;
            } else {
                const raw = new this.rawResultModel({
                    leadSource: leadSource as LeadSource,
                    leadId: lead._id,
                    externalId,
                    fbPayload: leadSource === LeadSource.facebook ? payload : null,
                    indiaMartPayload: leadSource === LeadSource.indiaMart ? payload : null,
                });
                await raw.save({ session });
                lead.rawResultId = raw._id as string;
            }
            await lead.save({ session });

            if (isNewLead) {
                await this.activityModel.create([{
                    leadId: lead._id,
                    activityType: ActivityType.LEAD_CAPTURE,
                    subject: 'Lead Created',
                    description: `Lead auto-created from ${leadSource}`,
                    prevStage: null,
                    newStage: LeadStage.NEW,
                }], { session });
            }

            return lead

        })

        return res
    }


    async exportLeads(filters: any): Promise<Buffer> {
        const leads = await this.leadModel.find(filters).exec();
        const sheet = xlsx.utils.json_to_sheet(leads);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, sheet, 'Leads');
        return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    }

    async getAllLeads(query: {
        search?: string;
        status?: string;
        source?: string;
        assignedTo?: Types.ObjectId | string;
        stage?: string;
        leadType?: string;
        createdAtFrom?: string;
        createdAtTo?: string;
        lastUpdatedFrom?: string;
        lastUpdatedTo?: string;
        pendingFollowup?: boolean;
        page?: number;
        limit?: number;
        sortBy?: string;
        sortOrder?: 'asc' | 'desc';
    }, user?: AccountDocument): Promise<{ leads: Lead[]; total: number; page: number; totalPages: number }> {
        const {
            search,
            status,
            source,
            assignedTo,
            stage,
            leadType,
            createdAtFrom,
            createdAtTo,
            lastUpdatedFrom,
            lastUpdatedTo,
            pendingFollowup,
            page = 1,
            limit = 20,
            sortBy = 'createdAt',
            sortOrder = 'desc',
        } = query;

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        if (search) {
            filters.$or = [
                { name: { $regex: search, $options: 'i' } },
                { phoneNumber: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }

        if (status) filters.status = status;
        if (source) filters.firstSource = source;
        if (assignedTo) filters.assignedTo = assignedTo;
        if (stage) filters.currentStage = stage;
        if (leadType) filters.leadType = leadType;

        // Date filters
        if (createdAtFrom || createdAtTo) {
            filters.createdAt = {};
            if (createdAtFrom) filters.createdAt.$gte = new Date(createdAtFrom);
            if (createdAtTo) filters.createdAt.$lte = new Date(createdAtTo);
        }

        if (lastUpdatedFrom || lastUpdatedTo) {
            filters.updatedAt = {};
            if (lastUpdatedFrom) filters.updatedAt.$gte = new Date(lastUpdatedFrom);
            if (lastUpdatedTo) filters.updatedAt.$lte = new Date(lastUpdatedTo);
        }

        if (String(pendingFollowup) == 'true') {
            const today = new Date();
            today.setHours(23, 59, 59, 999);

            const leadsWithPendingFollowups = await this.followupModel
                .find({
                    isCompleted: false,
                    dueDate: { $lte: today }
                })
                .distinct('leadId')
                .exec();

            filters._id = { $in: leadsWithPendingFollowups };
        }

        console.log(filters)

        const total = await this.leadModel.countDocuments(filters).exec();
        const leads = await this.leadModel
            .find(filters)
            .populate('assignedTo', 'name email')
            .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .exec();

        return {
            leads,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }

    async getLeads(filters: any, sortBy: string, sortOrder: 'asc' | 'desc', page: number, limit: number): Promise<Lead[]> {
        return this.leadModel.find(filters)
            .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .exec();
    }

    async updateLead(id: string, leadData: UpdateLeadDto) {
        return await this.leadModel.findByIdAndUpdate(id, leadData, { new: true }).exec();
    }

    async getLeadById(id: string) {
        const objId = new Types.ObjectId(id)
        const lead = await this.leadModel
            .findById(objId)
            .populate('assignedTo', 'name email')
            .exec();

        if (!lead) throw new NotFoundException('Lead not found');

        // Get related data
        const activities = await this.activityModel
            .find({ leadId: objId })
            .populate('performedBy', 'name')
            .sort({ createdAt: -1 })
            .exec();

        const followups = await this.followupModel
            .find({ leadId: objId })
            .sort({ dueDate: 1, isCompleted: -1 })
            .exec();

        const notes = await this.noteModel
            .find({ leadId: objId })
            .populate('createdBy', 'name')
            .sort({ isImportant: -1, createdAt: -1, })
            .exec();

        const rawResult = await this.rawResultModel.findOne({ leadId: lead._id }).lean(true).exec();
        // Removed Facebook service call

        return {
            ...lead.toObject(),
            activities,
            followups,
            notes,
            sourceDetails: { ...rawResult, },
        };
    }


    async checkDuplicate(phone?: string, email?: string): Promise<Lead[]> {
        if (!phone && !email) return [];

        const conditions = [];
        if (phone) conditions.push({ phoneNumber: phone });
        if (email) conditions.push({ email: email });

        return this.leadModel
            .find({ $or: conditions, deletedAt: { $exists: false } })
            .select('name phoneNumber email firstSource currentStage')
            .exec();
    }

    async softDeleteLead(id: string) {
        return await this.leadModel.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true }).exec();
    }



    async updateLeadStage(id: string, stage: LeadStage, notes?: string, performedBy?: Types.ObjectId) {
        const lead = await this.leadModel.findById(id).exec();

        if (!lead) throw new NotFoundException('Lead not found');

        const prevStage = lead.currentStage;
        lead.currentStage = stage;
        await lead.save();

        // Automatically log stage change as activity
        await this.activityModel.create({
            leadId: id,
            activityType: 'meeting',
            subject: `Stage changed from ${prevStage} to ${stage}`,
            description: notes || `Lead stage updated`,
            prevStage,
            newStage: stage,
            performedBy,
        });

        return lead;
    }



    async getLeadActivities(leadId: string): Promise<Activity[]> {
        return this.activityModel.find({ leadId }).exec();
    }


    async getLeadsBySource(): Promise<any> {
        return this.leadModel.aggregate([
            { $group: { _id: '$firstSource', count: { $sum: 1 } } },
        ]).exec();
    }

    async getLeadsByStage(user: AccountDocument): Promise<any> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }


        return await this.leadModel.aggregate([
            { $match: filters },
            { $group: { _id: '$currentStage', count: { $sum: 1 } } },
        ]).exec();
    }

    async getFollowUpAlerts(user: AccountDocument): Promise<any> {
        const userId = user._id
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const dueToday = await this.followupModel.countDocuments({
            ...(user.role == BstRoles.ADMIN ? {} : { assignedTo: userId }),
            dueDate: { $gte: today, $lt: tomorrow },
            isCompleted: false,
        }).exec();

        const overdue = await this.followupModel.countDocuments({
            ...(user.role == BstRoles.ADMIN ? {} : { assignedTo: userId }),
            dueDate: { $lt: today },
            isCompleted: false,
        }).exec();

        return { dueToday, overdue };
    }

    async getRecentActivity(user: AccountDocument): Promise<Activity[]> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        const leadIds = await this.leadModel.find(filters).distinct('_id').lean(true)
        return this.activityModel.find({ leadId: { $in: leadIds } }).populate('performedBy', '_id name').sort({ createdAt: -1 }).limit(10).exec();
    }

    async getDashboardStats(user: AccountDocument): Promise<any> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        const totalLeads = await this.leadModel.countDocuments(filters).exec();
        const activeLeads = await this.leadModel.countDocuments({ status: { $nin: [LeadStatus.CONVERTED, LeadStatus.CLOSED_LOST, LeadStatus.CLOSED_WON, LeadStatus.LOST] }, ...filters }).exec();
        const convertedLeads = await this.leadModel.countDocuments({ status: { $in: [LeadStatus.CONVERTED, LeadStatus.CLOSED_WON] }, ...filters }).exec();
        const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;

        return { totalLeads, activeLeads, convertedLeads, conversionRate };
    }

    async getTeamPerformance(user: AccountDocument): Promise<any> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        const teamStats = await this.leadModel.aggregate([
            {
                $match: {
                    assignedTo: { $exists: true, $ne: null },
                    ...filters
                }
            },
            {
                $group: {
                    _id: '$assignedTo',
                    assigned: { $sum: 1 },
                    converted: {
                        $sum: {
                            $cond: [
                                { $in: ['$status', [LeadStatus.CONVERTED, LeadStatus.CLOSED_WON]] },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            // {
            //     $addFields: {
            //         assignedToObj: { $toObjectId: '$_id' }
            //     }
            // },
            {
                $lookup: {
                    from: AccountDbName,
                    localField: '_id',
                    foreignField: '_id',
                    as: 'account'
                }
            },
            {
                $unwind: '$account'
            },
            {
                $project: {
                    _id: 1,
                    name: '$account.name',
                    email: '$account.email',
                    assigned: 1,
                    converted: 1,
                    conversionRate: {
                        $cond: [
                            { $gt: ['$assigned', 0] },
                            { $multiply: [{ $divide: ['$converted', '$assigned'] }, 100] },
                            0
                        ]
                    }
                }
            }
        ]).exec();

        // Get pending follow-ups for each salesperson
        const pendingFollowups = await this.followupModel.aggregate([
            {
                $match: {
                    isCompleted: false,
                    dueDate: { $lte: new Date() }
                }
            },
            {
                $group: {
                    _id: '$assignedTo',
                    pending: { $sum: 1 }
                }
            }
        ]).exec();

        const pendingMap = new Map(pendingFollowups.map(p => [String(p._id), p.pending]));

        return teamStats.map(stat => ({
            ...stat,
            pending: pendingMap.get(String(stat._id)) || 0
        }));
    }

    async getFollowupStatistics(user: AccountDocument): Promise<any> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const completed = await this.followupModel.countDocuments({
            isCompleted: true,
            completedAt: { $gte: startOfMonth },
            ...filters
        }).exec();

        const pending = await this.followupModel.countDocuments({
            isCompleted: false,
            dueDate: { $gte: now },
            ...filters
        }).exec();

        const missed = await this.followupModel.countDocuments({
            isCompleted: false,
            dueDate: { $lt: now },
            ...filters
        }).exec();

        return { completed, pending, missed };
    }

    async website(payload: WebsiteDto) {
        if (!payload.name || !payload.contact) {
            throw new Error('name and contact are required')
        }
        const leadPayload: Partial<Lead> = {
            name: payload.name,
            phoneNumber: payload.contact,
            address: { full: payload.address },
            firstSource: LeadSource.websit,
            monthlyBill: payload.monthlyBill || 0,
        }

        return await this.createLead(leadPayload)
    }

    async getSourceConversionStats(user: AccountDocument): Promise<any> {

        const filters: any = { deletedAt: { $exists: false } };

        if (user && user.role !== BstRoles.ADMIN) {
            filters.assignedTo = user._id;
        }

        return await this.leadModel.aggregate([
            { $match: filters },
            {
                $group: {
                    _id: '$firstSource',
                    total: { $sum: 1 },
                    converted: {
                        $sum: {
                            $cond: [
                                { $in: ['$status', [LeadStatus.CONVERTED, LeadStatus.CLOSED_WON]] },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            {
                $project: {
                    _id: 1,
                    total: 1,
                    converted: 1,
                    conversionRate: {
                        $cond: [
                            { $gt: ['$total', 0] },
                            { $multiply: [{ $divide: ['$converted', '$total'] }, 100] },
                            0
                        ]
                    }
                }
            }
        ]).exec();
    }

    // Methods removed


    async deleteNote(id: string) {
        return await this.noteModel.findByIdAndDelete(id).exec();
    }

    async updateNote(id: string, noteData: any) {
        return await this.noteModel.findByIdAndUpdate(id, noteData, { new: true }).exec();
    }

    async createNote(leadId: string, noteData: any, createdBy: Types.ObjectId): Promise<Note> {
        const note = new this.noteModel({
            leadId,
            createdBy,
            ...noteData,
        });
        return note.save();
    }

    async getLeadNotes(leadId: string): Promise<Note[]> {
        return this.noteModel.find({ leadId }).exec();
    }

    async getOverdueFollowUps(user: AccountDocument): Promise<Followup[]> {
        const userId = user._id
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        return this.followupModel.find({
            ...(user.role == BstRoles.ADMIN ? {} : { assignedTo: userId }),
            dueDate: { $lt: today },
            isCompleted: false,
        }).exec();
    }

    async getDueFollowUps(user: AccountDocument): Promise<Followup[]> {
        const userId = user._id
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        return this.followupModel.find({
            ...(user.role == BstRoles.ADMIN ? {} : { assignedTo: userId }),
            dueDate: { $gte: today, $lt: tomorrow },
            isCompleted: false,
        }).exec();
    }

    async deleteFollowUp(id: string) {
        return await this.followupModel.findByIdAndDelete(id).exec();
    }

    async updateFollowUp(id: string, followupData: any) {
        return await this.followupModel.findByIdAndUpdate(id, followupData, { new: true }).exec();
    }

    async completeFollowup(id: string, extraData: any, performedBy: Types.ObjectId) {

        const res = this.mongoTxnService.executeTransaction(this.followupModel.db, async (session: ClientSession) => {

            const followup = await this.followupModel.findById(id).session(session);

            if (!followup) throw new NotFoundException('Followup not found');

            const lead = await this.leadModel.findById(followup?.leadId).session(session);

            followup.isCompleted = true;
            followup.completedAt = new Date();
            await followup.save({ session });

            // Map followup type to activity type
            let activityType: ActivityType;
            switch (followup.type) {
                case FollowupType.call:
                    activityType = ActivityType.CALL_MADE;
                    break;
                case FollowupType.email:
                    activityType = ActivityType.EMAIL_SENT;
                    break;
                case FollowupType.meeting:
                    activityType = ActivityType.MEETING_DONE;
                    break;
                case FollowupType.whatsapp:
                    activityType = ActivityType.WHATSAPP_MESSAGE;
                    break;
                default:
                    activityType = ActivityType.FOLLOW_UP_COMPLETED;
            }

            const activityData: Partial<Activity> = {
                leadId: followup.leadId,
                activityType: activityType,
                subject: extraData.subject || `${followup.type} completed`,
                description: extraData.description || followup.notes,
                prevStage: lead && lead.currentStage ? lead.currentStage : LeadStage.NEW,
                newStage: extraData.newStage,
            };

            if (followup.type === FollowupType.call && extraData.callDetails) {
                activityData.callDetails = extraData.callDetails;
            } else if (followup.type === FollowupType.email && extraData.emailDetails) {
                activityData.emailDetails = extraData.emailDetails;
            } else if (followup.type === FollowupType.meeting && extraData.meetingDetails) {
                activityData.meetingDetails = extraData.meetingDetails;
            }

            const activity = await this.createActivity(followup.leadId, activityData, performedBy, session);

            return { message: 'Followup completed and activity created', activity };
        })


        return res

    }

    async createFollowUp(leadId: string, followupData: any, createdBy: Types.ObjectId): Promise<Followup> {
        const lead = await this.leadModel.findById(leadId).select('assignedTo nextFollowUpDate');

        const followup = new this.followupModel({
            leadId,
            createdBy,
            assignedTo: followupData.assignedTo || lead?.assignedTo || createdBy,
            ...followupData,
        });
        const data = await followup.save();

        if (lead && ((data.dueDate < lead.nextFollowUpDate) || !lead.nextFollowUpDate)) {
            lead.nextFollowUpDate = data.dueDate
            await lead.save()
        }

        return data
    }

    async getLeadFollowUps(leadId: string): Promise<Followup[]> {
        return this.followupModel.find({ leadId }).exec();
    }

    async deleteActivity(id: string) {
        return await this.activityModel.findByIdAndDelete(id).exec();
    }

    async updateActivity(id: string, activityData: any) {
        return await this.activityModel.findByIdAndUpdate(id, activityData, { new: true }).exec();
    }

    async createActivity(leadId: string, activityData: any, performedBy: Types.ObjectId, session?: ClientSession): Promise<Activity> {
        const lastActivity = await this.activityModel.findOne({ leadId: new Types.ObjectId(leadId) }).sort({ createdAt: -1 }).lean(true).session(session || null)
        const activity = new this.activityModel({
            leadId,
            prevStage: lastActivity?.newStage || '',
            performedBy,
            ...activityData,
        });

        if (activityData.newStage) {
            const lead = await this.leadModel.findById(leadId).session(session || null);

            if (!lead) throw new NotFoundException();

            const prevStage = lead.currentStage;
            lead.currentStage = activityData.newStage;
            lead.lastContactDate = new Date();

            if (!lead?.firstContactDate) {
                lead.firstContactDate = new Date();
            }

            // Auto-update status based on stage
            if (activityData.newStage === LeadStage.CONVERTED) {
                lead.status = LeadStatus.CLOSED_WON;
                lead.isConverted = true;
                lead.conversionDate = new Date();
            } else if (activityData.newStage === LeadStage.LOST) {
                lead.status = LeadStatus.CLOSED_LOST;
                lead.isLost = true;
                lead.lostDate = new Date();
            } else if (prevStage === LeadStage.LOST && activityData.newStage === LeadStage.REOPENED) {
                lead.status = LeadStatus.OPEN;
                lead.isLost = false;
            } else if (activityData.newStage === LeadStage.NOT_QUALIFIED || activityData.newStage == LeadStage.UNREACHABLE) {
                lead.status = LeadStatus.CLOSED_LOST;
                lead.isLost = true;
                lead.lostDate = new Date();
            }

            await lead.save({ session });

            // Auto-close pending follow-ups if activity type matches
            const activityType = activityData.activityType;
            if (activityType) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const tomorrow = new Date(today);
                tomorrow.setDate(tomorrow.getDate() + 1);

                // Map activity type to followup type for matching
                let followupType: FollowupType | null = null;
                if (activityType === ActivityType.CALL_MADE || activityType === ActivityType.CALL_RECEIVED) {
                    followupType = FollowupType.call;
                } else if (activityType === ActivityType.EMAIL_SENT) {
                    followupType = FollowupType.email;
                } else if (activityType === ActivityType.MEETING_DONE || activityType === ActivityType.MEETING_SCHEDULED) {
                    followupType = FollowupType.meeting;
                } else if (activityType === ActivityType.WHATSAPP_MESSAGE) {
                    followupType = FollowupType.whatsapp;
                }

                // Find pending follow-ups of the same type due today
                if (followupType) {
                    const pendingFollowups = await this.followupModel.find({
                        leadId: new Types.ObjectId(leadId),
                        type: followupType,
                        dueDate: { $gte: today, $lt: tomorrow },
                        isCompleted: false,
                    }).session(session || null);

                    // Auto-close matching follow-ups
                    for (const followup of pendingFollowups) {
                        followup.isCompleted = true;
                        followup.completedAt = new Date();
                        await followup.save({ session });

                        // Add activity for auto-closed follow-up
                        await this.activityModel.create([{
                            leadId,
                            activityType: ActivityType.FOLLOW_UP_COMPLETED,
                            subject: 'Follow-up Auto Closed',
                            description: `${followupType} follow-up automatically closed due to ${activityType} activity`,
                            performedBy,
                            prevStage: lead.currentStage,
                            newStage: lead.currentStage,
                        }], { session });
                    }
                }
            }
        }

        return activity.save({ session });
    }

    async addActivity(leadId: string, activityData: Partial<Activity>) {
        const activity = new this.activityModel({
            leadId,
            ...activityData,
        });
        return await activity.save();
    }

    async bulkImportLeads(leads: Array<any>, defaultSource: LeadSource, defaultAssignedTo?: Types.ObjectId): Promise<{ success: number; failed: number; errors: any[] }> {
        let success = 0;
        let failed = 0;
        const errors = [];

        for (const leadData of leads) {
            try {
                // Check for duplicate
                const existing = await this.checkDuplicate(leadData.phoneNumber, leadData.email);
                if (existing.length > 0) {
                    errors.push({
                        lead: leadData,
                        error: 'Duplicate lead found',
                    });
                    failed++;
                    continue;
                }

                const newLead = await this.leadModel.create({
                    name: leadData.name,
                    phoneNumber: leadData.phoneNumber,
                    alternateNo: leadData.alternateNo,
                    whatsappNo: leadData.whatsappNo,
                    email: leadData.email,
                    firstSource: defaultSource,
                    latestSources: [defaultSource],
                    currentStage: LeadStage.NEW,
                    status: LeadStatus.OPEN,
                    assignedTo: defaultAssignedTo,
                    description: leadData.description,
                });

                // Auto-create "Lead Created" activity for bulk import
                await this.activityModel.create({
                    leadId: newLead._id,
                    activityType: ActivityType.LEAD_CAPTURE,
                    subject: 'Lead Created',
                    description: `Lead created via bulk import from ${defaultSource}`,
                    prevStage: null,
                    newStage: LeadStage.NEW,
                });

                success++;
            } catch (error) {
                errors.push({
                    lead: leadData,
                    error: error.message,
                });
                failed++;
            }
        }

        return { success, failed, errors };
    }

    // Lead Assignment Configuration Methods
    async createOrUpdateLeadAssignment(source: LeadSource, assignedSalespeople: Types.ObjectId[], autoAssign: boolean = true, assignmentStrategy: string = 'round-robin') {
        const existing = await this.leadAssignmentModel.findOne({ source }).exec();

        if (existing) {
            existing.assignedSalespeople = assignedSalespeople;
            existing.autoAssign = autoAssign;
            existing.assignmentStrategy = assignmentStrategy;
            existing.lastAssignedIndex = 0;
            return await existing.save();
        } else {
            const assignment = new this.leadAssignmentModel({
                source,
                assignedSalespeople,
                autoAssign,
                assignmentStrategy,
                lastAssignedIndex: 0,
            });
            return await assignment.save();
        }
    }

    async getLeadAssignments() {
        return await this.leadAssignmentModel.find().populate('assignedSalespeople', 'name email').exec();
    }

    async getLeadAssignmentBySource(source: LeadSource) {
        return await this.leadAssignmentModel.findOne({ source }).populate('assignedSalespeople', 'name email').exec();
    }

    async deleteLeadAssignment(source: LeadSource) {
        return await this.leadAssignmentModel.findOneAndDelete({ source }).exec();
    }

    // Get salespeople for assignment dropdown (with permission filtering)
    async getSalespeopleForAssignment(user: AccountDocument) {
        const query: any = {
            accountType: AccountType.BST,
            status: AccountStatus.ACTIVE,
        };

        // If not admin, only return self
        if (user.role !== BstRoles.ADMIN) {
            query._id = user._id;
        }

        return await this.accountService.getAccountsByQueryAndSelect(query, ['_id', 'name', 'email', 'role'], 'array');
    }

    async getLeadByPhoneNumber(phoneNumber: string) {
        return await this.leadModel.findOne({ phoneNumber }).lean()
    }

    async closeNotQualifiedAndUnreachableData() {

        await this.leadModel.updateMany({ currentStage: { $in: [LeadStage.NOT_QUALIFIED, LeadStage.UNREACHABLE] } }, { $set: { status: LeadStatus.CLOSED_LOST } })

    }

}
