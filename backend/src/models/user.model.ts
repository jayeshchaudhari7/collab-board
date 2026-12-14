import bcrypt from "bcryptjs";
import { model, Schema, type InferSchemaType } from "mongoose";

export const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, select: false, required: function (this: { googleId?: string }) { return !this.googleId; } },
    refreshToken: { type: String, select: false, default: null },
    role: { type: String, enum: ["Admin", "Member"], default: "Member", required: true },
    avatarUrl: { type: String, default: null },
    googleId: { type: String, unique: true, sparse: true, select: false },
    resetTokenHash: { type: String, select: false, default: null },
    resetTokenExpiresAt: { type: Date, select: false, default: null },
  },
  { timestamps: true },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

export type UserSchemaType = InferSchemaType<typeof userSchema>;
export const UserModel = model<UserSchemaType>("User", userSchema);
