import { Schema, model } from 'mongoose';
import { LISTING, NODE, PROFILE } from '../../utils/fieldLimits.js';
import { ImageSchema, maxItems } from '../schemas/image.js';

const TYPES = ['sell', 'buy', 'trade', 'give'];
const CATEGORIES = ['board', 'device', 'antenna', 'power', 'accessory'];
const RADIO_CATEGORIES = ['board', 'device'];
const BAND_CATEGORIES = [...RADIO_CATEGORIES, 'antenna'];
const PRICED_TYPES = ['sell', 'buy'];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'PLN', 'CZK', 'CHF', 'SEK', 'NOK', 'DKK', 'RON', 'UAH', 'CAD', 'AUD', 'NZD'];
const BANDS = ['868', '433', '915'];
const CONDITIONS = ['new', 'used', 'broken'];
const DELIVERIES = ['shipping', 'pickup'];
const STATUSES = ['active', 'reserved', 'ended', 'removed'];
const OPEN_STATUSES = ['active', 'reserved'];
const MAX_REASON_LENGTH = 500;

const ListingSchema = new Schema({
	seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },
	type: { type: String, enum: TYPES, required: true },
	title: { type: String, trim: true, required: true, minlength: LISTING.title.min, maxlength: LISTING.title.max },
	description: { type: String, trim: true, required: true, minlength: LISTING.description.min, maxlength: LISTING.description.max },
	category: { type: String, enum: CATEGORIES, required: true },
	model: { type: String, trim: true, maxlength: NODE.modelMax },
	band: { type: String, enum: BANDS },
	condition: { type: String, enum: CONDITIONS },
	price: { type: Number, min: LISTING.price.min, max: LISTING.price.max, validate: { validator: Number.isInteger, message: '{PATH} must be an integer.' } },
	currency: { type: String, enum: CURRENCIES, required() { return this.price != null; } },
	negotiable: { type: Boolean, default: false },
	delivery: { type: [{ type: String, enum: DELIVERIES }], default: [] },
	region: { type: String, trim: true, maxlength: PROFILE.placeMax },
	photos: { type: [ImageSchema], default: [], validate: maxItems(LISTING.photosMax, 'photos') },
	status: { type: String, enum: STATUSES, default: 'active' },
	expiresAt: { type: Date, required: true },
	remindedAt: Date,
	endedAt: Date,
	review: {
		status: { type: String, enum: ['pending', 'approved'], default: 'approved' },
		by: { type: Schema.Types.ObjectId, ref: 'User' },
		at: Date,
	},
	removal: {
		by: { type: Schema.Types.ObjectId, ref: 'User' },
		at: Date,
		reason: { type: String, trim: true, maxlength: MAX_REASON_LENGTH },
	},
}, { versionKey: false, timestamps: true });

ListingSchema.index({ status: 1, createdAt: -1 });
ListingSchema.index({ status: 1, expiresAt: 1 });
ListingSchema.index({ seller: 1, createdAt: -1 });
ListingSchema.index({ 'review.status': 1, createdAt: 1 });

export default model('Listing', ListingSchema);

export {
	TYPES,
	CATEGORIES,
	RADIO_CATEGORIES,
	BAND_CATEGORIES,
	PRICED_TYPES,
	CURRENCIES,
	BANDS,
	CONDITIONS,
	DELIVERIES,
	STATUSES,
	OPEN_STATUSES,
	MAX_REASON_LENGTH
};
