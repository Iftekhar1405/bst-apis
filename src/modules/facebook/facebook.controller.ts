import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { FacebookService } from './facebook.service';
import { UpdateFieldMappingDto } from './dto/update-field-mapping.dto';

@Controller('facebook')
export class FacebookController {
  constructor(private readonly facebookService: FacebookService) { }

  @Post('pages')
  async fetchPages() {
    return await this.facebookService.fetchPages()
  }

  @Post('forms')
  async fetchForms() {
    return await this.facebookService.fetchForms()
  }

  @Post('forms/:id')
  async fetchFormLeads(@Param('id') formId: string) {
    return await this.facebookService.fetchLeads(formId)
  }

  @Post('form/fields/:id')
  async fetchFormFields(@Param('id') formId: string) {
    return await this.facebookService.fetchFormFields(formId)
  }

  @Post('form-field-map/:formId')
  async updateFormMappings(
    @Param('formId') formId: string,
    @Body() dto: UpdateFieldMappingDto,
  ) {
    return await this.facebookService.updateFieldMappings(formId, dto);
  }

  @Get('saved-forms')
  async fetchSavedForms() {
    return await this.facebookService.fetchSavedForms()
  }
}
