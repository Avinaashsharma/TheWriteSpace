/**
 * Return safe user profile fields (never exposes password or OTP metadata).
 */
const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  bio: user.bio,
  avatarUrl: user.avatarUrl,
  isVerified: user.isVerified !== false,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export default formatUser;
