import { Body, Controller, Delete, Get, Param, Post, Put, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { LeadService } from './lead.service';
import { Lead } from './schemas/lead.schema';
import { Activity } from './schemas/activity.schema';
import { Followup } from './schemas/followup.schema';
import { Note } from './schemas/note.schema';
import { CreateLeadDto, UpdateLeadDto, GetLeadsQueryDto, BulkImportLeadDto, CheckDuplicateDto, UpdateLeadStageDto, ConvertLeadDto } from './dto/lead.dto';
import { CreateActivityDto, UpdateActivityDto } from './dto/activity.dto';
import { CreateFollowupDto, UpdateFollowupDto } from './dto/followup.dto';
import { CreateNoteDto, UpdateNoteDto } from './dto/note.dto';
import * as xlsx from 'xlsx';
import { Authorized } from '../../decorators/authorized.decorator';
import { CurrentUser } from '../../decorators/current.user.decorator';
import { AccountDocument } from '../schema/account.schema';
import { use } from 'passport';
import { FacebookWebhookDto } from '../facebook/dto/webhook.dto';
import { WebsiteDto } from './dto/website.dto';


@Controller('leads')
export class LeadController {
    constructor(private readonly leadService: LeadService) { }

    @Get('all')
    @Authorized()
    async getAllLeads(@Query() query: GetLeadsQueryDto, @CurrentUser() user: AccountDocument) {
        return await this.leadService.getAllLeads(query, user);
    }

    @Post('website')
    website(@Body() payload: WebsiteDto) {
        return this.leadService.website(payload);
    }


    @Get('facebook/webhook')
    verifyWebhook(@Query() query: any) {
        if (query['hub.verify_token'] === process.env.FB_VERIFY_TOKEN) {
            return query['hub.challenge'];
        }
        return 'Invalid token';
    }

    @Post('facebook/webhook')
    facebookWebHook(@Body() payload: FacebookWebhookDto) {
        return this.leadService.fbWebHook(payload);
    }

    @Post()
    createLead(@Body() leadData: CreateLeadDto): Promise<Lead> {
        return this.leadService.createLead(leadData);
    }

    @Put(':id/stage')
    async updateLeadStage(@Param('id') id: string, @Body() dto: UpdateLeadStageDto) {
        return await this.leadService.updateLeadStage(id, dto.stage, dto.notes);
    }

    @Post(':id/activities')
    @Authorized()
    async createActivity(@Param('id') id: string, @Body() activityData: CreateActivityDto, @CurrentUser() user: AccountDocument): Promise<Activity> {
        return await this.leadService.createActivity(id, activityData, user._id);
    }

    @Put('activities/:id')
    async updateActivity(@Param('id') id: string, @Body() activityData: UpdateActivityDto) {
        return await this.leadService.updateActivity(id, activityData);
    }

    @Post(':id/followups')
    @Authorized()
    async createFollowUp(@Param('id') id: string, @Body() followupData: CreateFollowupDto, @CurrentUser() user: AccountDocument): Promise<Followup> {
        return await this.leadService.createFollowUp(id, followupData, user._id);
    }

    @Put('followups/:id')
    async updateFollowUp(@Param('id') id: string, @Body() followupData: UpdateFollowupDto) {
        return await this.leadService.updateFollowUp(id, followupData);
    }

    @Put('followups/complete/:id')
    @Authorized()
    async completeFollowUp(@Param('id') id: string, @Body() extraData: any, @CurrentUser() user: AccountDocument) {
        return await this.leadService.completeFollowup(id, extraData, user._id);
    }

    @Post(':id/notes')
    @Authorized()
    async createNote(@Param('id') id: string, @Body() noteData: CreateNoteDto, @CurrentUser() user: AccountDocument) {
        return await this.leadService.createNote(id, noteData, user._id);
    }

    @Put('notes/:id')
    async updateNote(@Param('id') id: string, @Body() noteData: UpdateNoteDto) {
        return await this.leadService.updateNote(id, noteData);
    }

    @Get('dashboard/leads-by-source')
    async getLeadsBySource(): Promise<any> {
        return await this.leadService.getLeadsBySource();
    }

    @Get('dashboard/leads-by-stage')
    @Authorized()
    async getLeadsByStage(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getLeadsByStage(user);
    }

    @Get('dashboard/follow-up-alerts')
    @Authorized()
    async getFollowUpAlerts(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getFollowUpAlerts(user);
    }

    @Get('dashboard/recent-activity')
    @Authorized()
    async getRecentActivity(@CurrentUser() user: AccountDocument): Promise<Activity[]> {
        return await this.leadService.getRecentActivity(user);
    }

    @Get('dashboard/stats')
    @Authorized()
    async getDashboardStats(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getDashboardStats(user);
    }

    @Get('dashboard/team-performance')
    @Authorized()
    async getTeamPerformance(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getTeamPerformance(user);
    }

    @Get('dashboard/followup-statistics')
    @Authorized()
    async getFollowupStatistics(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getFollowupStatistics(user);
    }

    @Get('dashboard/source-conversion')
    @Authorized()
    async getSourceConversionStats(@CurrentUser() user: AccountDocument): Promise<any> {
        return await this.leadService.getSourceConversionStats(user);
    }



    @Get()
    async getLeads(
        @Query('sortBy') sortBy: string = 'createdAt',
        @Query('sortOrder') sortOrder: 'asc' | 'desc' = 'desc',
        @Query('page') page: number = 1,
        @Query('limit') limit: number = 10,
        @Query() filters: any,
    ): Promise<Lead[]> {
        return await this.leadService.getLeads(filters, sortBy, sortOrder, page, limit);
    }

    // Lead Assignment Configuration Endpoints
    @Post('assignments')
    @Authorized()
    async createOrUpdateLeadAssignment(@Body() dto: any) {
        return await this.leadService.createOrUpdateLeadAssignment(
            dto.source,
            dto.assignedSalespeople,
            dto.autoAssign,
            dto.assignmentStrategy
        );
    }

    @Get('assignments')
    @Authorized()
    async getLeadAssignments() {
        return await this.leadService.getLeadAssignments();
    }

    @Get('assignments/:source')
    @Authorized()
    async getLeadAssignmentBySource(@Param('source') source: string) {
        return await this.leadService.getLeadAssignmentBySource(source as any);
    }

    @Delete('assignments/:source')
    @Authorized()
    async deleteLeadAssignment(@Param('source') source: string) {
        return await this.leadService.deleteLeadAssignment(source as any);
    }

    /**
     * @description One Time Api, Delete after running it once
     * @usage used in leads, no frontend integration for it
     * @businessLogic old data with stage as NOT_QUALIFIED and UNREACHABLE are still open, this api will close those
     **/
    @Get('close-notqualified-and-unreachabledata')
    async closeNotQualifiedAndUnreachableData() {
        await this.leadService.closeNotQualifiedAndUnreachableData()
    }


    @Get(':id')
    async getLeadById(@Param('id') id: string) {
        return await this.leadService.getLeadById(id);
    }

    @Put(':id')
    async updateLead(@Param('id') id: string, @Body() leadData: UpdateLeadDto) {
        return await this.leadService.updateLead(id, leadData);
    }

    @Delete(':id')
    async softDeleteLead(@Param('id') id: string) {
        return await this.leadService.softDeleteLead(id);
    }
}
