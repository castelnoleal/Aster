import {Model} from '@nozbe/watermelondb';
import {field, text} from '@nozbe/watermelondb/decorators';

export default class Project extends Model {
  static table = 'projects';

  @text('name') name!: string;
  @text('owner_pal_id') ownerPalId?: string;
  @text('notes') notes!: string;
  @field('recall') recall!: boolean;
  @field('created_at') createdAt!: number;
  @field('updated_at') updatedAt!: number;
}
