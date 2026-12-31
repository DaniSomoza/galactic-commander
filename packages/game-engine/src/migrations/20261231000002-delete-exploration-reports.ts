import { Db } from 'mongodb'

import { EXPLORATION_REPORT_MESSAGE_TYPE } from '../domain/types/IMessage'

// The automatic explorations filled the inboxes with a report of every planet. The project owner decided
// to delete all the exploration reports, also the manual ones. The planets continue explored.
export async function up(db: Db) {
  await db.collection('messages').deleteMany({ type: EXPLORATION_REPORT_MESSAGE_TYPE })
}
