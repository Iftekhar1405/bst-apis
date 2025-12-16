import { forwardRef, Module } from '@nestjs/common';
import { LeadService } from './lead.service';
import { Lead, LeadSchema } from './schemas/lead.schema';
import { RawResult, RawResultSchema } from './schemas/raw-results.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { LeadController } from './lead.controller';
import { Followup, FollowupSchema } from './schemas/followup.schema';
import { Note, NoteSchema } from './schemas/note.schema';
import { Activity, ActivitySchema } from './schemas/activity.schema';
import { LeadAssignment, LeadAssignmentSchema } from './schemas/lead-assignment.schema';
import { CommonModule } from '../common';
import { AuthModule } from '../auth/auth.module';
import { FacebookModule } from '../facebook/facebook.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Lead.name, schema: LeadSchema },
      { name: RawResult.name, schema: RawResultSchema },
      { name: Followup.name, schema: FollowupSchema },
      { name: Note.name, schema: NoteSchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: LeadAssignment.name, schema: LeadAssignmentSchema }
    ]),
    AuthModule,
    CommonModule,
    FacebookModule,
  ],
  controllers: [LeadController],
  providers: [LeadService],
  exports: [LeadService]
})
export class LeadModule { }
