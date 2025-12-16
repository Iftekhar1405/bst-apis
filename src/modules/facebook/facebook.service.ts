import { Injectable, NotFoundException, } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { FacebookPage } from './schemas/page.schema';
import { FacebookForm } from './schemas/form.schema';
import { FacebookLead } from './schemas/lead.schema';
import { HttpService } from '@nestjs/axios';
import { FacebookWebhookDto } from './dto/webhook.dto';
import { UpdateFieldMappingDto } from './dto/update-field-mapping.dto';

@Injectable()
export class FacebookService {
    facebookApiUrl = 'https://graph.facebook.com/v21.0'
    userAccessToken = process.env.FB_ACCESS_TOKEN
    pageId = process.env.FB_PAGE_ID
    pageAccessToken = process.env.FB_PAGE_ACCESS_TOKEN

    constructor(
        private readonly http: HttpService,
        @InjectModel(FacebookPage.name) private pageModel: Model<FacebookPage>,
        @InjectModel(FacebookForm.name) private formModel: Model<FacebookForm>,
        @InjectModel(FacebookLead.name) private leadModel: Model<FacebookLead>,
    ) { }

    async fetchPages() {
        const res = await this.http.axiosRef.get(
            `${this.facebookApiUrl}/me/accounts?access_token=${this.userAccessToken}`
        );
        for (const page of res.data.data) {
            await this.pageModel.updateOne(
                { pageId: page.id },
                { name: page.name, accessToken: page.access_token },
                { upsert: true }
            );
        }
        return res.data.data;
    }

    async fetchForms() {
        const res = await this.http.axiosRef.get(
            `${this.facebookApiUrl}/${this.pageId}/leadgen_forms?access_token=${this.pageAccessToken}`
        );

        const forms = res.data.data;

        for (const form of forms) {
            const fieldsUrl = `${this.facebookApiUrl}/${form.id}?fields=questions&access_token=${this.pageAccessToken}`;
            const fieldRes = await this.http.axiosRef.get(fieldsUrl);
            const questions = fieldRes.data.questions || [];

            const existingForm = await this.formModel.findOne({ formId: form.id });


            const existingMappings = existingForm?.fieldMappings || [];

            const mergedMappings = questions.map((q: any) => {
                const prevMapping = existingMappings.find(
                    (m) => m.facebookFieldName === q.key
                );

                return {
                    facebookFieldName: q.key,
                    facebookFieldLabel: q.label,
                    ourFieldKey: prevMapping?.ourFieldKey || '',
                    ourFieldLabel: prevMapping?.ourFieldLabel || '',
                    dataType: q.type || prevMapping?.dataType || 'string',
                };
            });

            await this.formModel.updateOne(
                { formId: form.id },
                {
                    pageId: this.pageId,
                    name: form.name,
                    status: form.status,
                    questions,
                    fieldMappings: mergedMappings,
                },
                { upsert: true }
            );
        }

        return this.formModel.find({ pageId: this.pageId }).lean();
    }


    async fetchSavedForms() {
        return await this.formModel.find().lean(true)
    }

    async updateFieldMappings(formId: string, dto: UpdateFieldMappingDto) {
        const form = await this.formModel.findById(formId);
        if (!form) throw new NotFoundException('Facebook form not found');

        form.fieldMappings = dto.mappings;

        console.log(dto)
        await form.save();

        return {
            message: 'Field mappings updated successfully',
            formId,
            totalMappings: dto?.mappings?.length,
        };
    }


    async fetchFormFields(formId: string) {
        const url = `${this.facebookApiUrl}/${formId}?fields=questions&access_token=${this.pageAccessToken}`;
        const res = await this.http.axiosRef.get(url);
        const questions = res.data.questions || [];

        return questions;
    }

    async fetchLeads(formId: string,) {
        const res = await this.http.axiosRef.get(
            `${this.facebookApiUrl}/${formId}/leads?access_token=${this.pageAccessToken}`
        );

        // Fetch form mappings
        const form = await this.formModel.findOne({ formId }).exec();

        for (const lead of res.data.data) {
            // Transform lead using mappings
            const transformedLead = await this.transformLeadWithMappings(lead, form);

            await this.leadModel.updateOne(
                { leadId: lead.id },
                {
                    formId,
                    pageId: lead.page_id,
                    createdTime: lead.created_time,
                    fieldData: lead.field_data,
                    mappedData: transformedLead.mappedFields || {},
                },
                { upsert: true }
            );
        }
        return res.data.data;
    }

    async fetchLeadById(leadgenId: string,) {
        const res = await this.http.axiosRef.get(
            `${this.facebookApiUrl}/${leadgenId}?access_token=${this.pageAccessToken}`
        );
        return res.data;
    }

    async getLeadsFromWebhook(payload: FacebookWebhookDto): Promise<any[]> {
        const leads = [];
        for (const entry of payload.entry) {
            for (const change of entry.changes) {
                if (change.field === 'leadgen') {
                    const leadgenId = change.value.leadgen_id;
                    const formId = change.value.form_id;
                    const adGroupId = change?.value?.adgroup_id || ''
                    const leadData = await this.fetchLeadById(leadgenId);

                    // Fetch form mappings
                    const form = await this.formModel.findOne({ formId }).exec();

                    // Transform lead data using field mappings
                    const transformedLead = await this.transformLeadWithMappings(leadData, form, adGroupId);
                    leads.push(transformedLead);
                }
            }
        }
        return leads;
    }

    private async transformLeadWithMappings(leadData: any, form: any, adGroupId?: string): Promise<any> {
        if (!form || !form.fieldMappings || form.fieldMappings.length === 0) {
            // No mappings found, return original data
            return leadData;
        }

        const mappedData: any = {
            originalData: leadData,
            formId: form.formId,
            adId: leadData?.ad_id,
            adGroupId: adGroupId || '',
            adsetId: leadData?.adset_id || '',
            campaignId: leadData?.campaign_id || '',
            mappedFields: {}
        };

        // Extract field_data from lead
        const fieldData = leadData.field_data || [];

        // Map each field using the field mappings
        for (const field of fieldData) {
            const mapping = form.fieldMappings.find(
                (m: any) => m.facebookFieldName === field.name
            );

            if (mapping && mapping.ourFieldKey) {
                // Get the value (Facebook returns values as array)
                const value = field.values && field.values.length > 0 ? field.values[0] : null;

                // Map to our field key
                mappedData.mappedFields[mapping.ourFieldKey] = value;
            }
        }

        return mappedData;
    }

    async getForm(id: string) {
        if (!id) return
        return await this.formModel.findOne({ formId: id }).lean(true)
    }
}
