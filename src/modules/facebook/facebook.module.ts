import { Module } from '@nestjs/common';
import { FacebookService } from './facebook.service';
import { FacebookController } from './facebook.controller';
import { FacebookForm, FacebookFormSchema } from './schemas/form.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { FacebookPage, FacebookPageSchema } from './schemas/page.schema';
import { FacebookLead, FacebookLeadSchema } from './schemas/lead.schema';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [
    HttpModule,
    MongooseModule.forFeature([
      { name: FacebookPage.name, schema: FacebookPageSchema },
      { name: FacebookForm.name, schema: FacebookFormSchema },
      { name: FacebookLead.name, schema: FacebookLeadSchema },
    ])],
  controllers: [FacebookController],
  providers: [FacebookService],
  exports: [FacebookService]
})
export class FacebookModule { }
