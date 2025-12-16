export class FacebookWebhookDto {
    object: string;
    entry: {
        id: string;
        changes: {
            field: string;
            value: {
                leadgen_id: string;
                form_id: string;
                adgroup_id?: string;
                page_id: string;
                created_time: number;
            };
        }[];
    }[];
}
