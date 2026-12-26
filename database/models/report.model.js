import { Schema, model } from 'mongoose';
import { GifSchema, AttachmentSchema } from '../schemas/messageContent.js';

const MESSAGE_REASONS = ['dislike', 'spam', 'harassment', 'misinformation', 'privateInfo', 'illegal', 'other'];
const LISTING_REASONS = ['scam', 'prohibited', 'spam', 'privateInfo', 'other'];
const REASONS = [...new Set([...MESSAGE_REASONS, ...LISTING_REASONS])];
const STATUSES = ['open', 'resolved', 'dismissed'];
const MAX_DETAILS_LENGTH = 500;

const ListingSnapshotSchema = new Schema({
	type: { type: String },
	title: String,
	description: String,
	price: Number,
	currency: String,
	photos: [String],
}, { _id: false });

const ReportSchema = new Schema({
	reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
	reported: { type: Schema.Types.ObjectId, ref: 'User', required: true },
	message: { type: Schema.Types.ObjectId, ref: 'Message', required() { return !this.listing; } },
	listing: { type: Schema.Types.ObjectId, ref: 'Listing' },
	snapshot: {
		listing: { type: ListingSnapshotSchema, default: undefined },
		body: { type: String, default: '' },
		gif: { type: GifSchema, default: undefined },
		attachments: { type: [AttachmentSchema], default: undefined },
		poll: { type: { _id: false, question: String, options: [String] }, default: undefined },
		card: { type: { _id: false, kind: String, name: String, publicKey: String }, default: undefined },
		context: { type: [{ _id: false, from: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date, text: String }], default: undefined },
		sentAt: { type: Date, required: true },
	},
	reason: { type: String, enum: REASONS, required: true },
	details: { type: String, maxlength: MAX_DETAILS_LENGTH },
	status: { type: String, enum: STATUSES, default: 'open' },
	reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
	reviewedAt: Date,
	resolution: { type: String, maxlength: MAX_DETAILS_LENGTH },
}, { versionKey: false, timestamps: { createdAt: true, updatedAt: false } });

const uniquePerReporter = field => [{ reporter: 1, [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $type: 'objectId' } } }];

ReportSchema.index(...uniquePerReporter('message'));
ReportSchema.index(...uniquePerReporter('listing'));
ReportSchema.index({ listing: 1, status: 1 }, { sparse: true });
ReportSchema.index({ status: 1, createdAt: -1 });
ReportSchema.index({ message: 1 });
ReportSchema.index({ reported: 1, createdAt: -1 });
ReportSchema.index({ 'snapshot.attachments.id': 1 }, { sparse: true });

export default model('Report', ReportSchema);

export { REASONS, MESSAGE_REASONS, LISTING_REASONS, STATUSES, MAX_DETAILS_LENGTH };
