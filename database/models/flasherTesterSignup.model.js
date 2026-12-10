import { Schema, model } from 'mongoose';

// Signups for the closed tests of the MeshCore Flasher app, collected by meshcorepolska.org, the map and the flasher; invited by
// tools/notify-testers.js of flasher.meshcoreprofiles.com.
const FlasherTesterSignupSchema = new Schema({
	email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
	language: { type: String, enum: ['pl', 'en'], default: 'pl' },
	consentAt: { type: Date, required: true },
	notifiedAt: { type: Date, default: null },
	threadMessageId: { type: String, default: null },
}, { timestamps: true, versionKey: false });

export default model('FlasherTesterSignup', FlasherTesterSignupSchema);
