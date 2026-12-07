// Mock profile: the logged-in user's record from mock/users.js (owner decision: no hard-coded contactInfo).
import { auth } from "../auth.js";
import { delay, fail } from "./_util.js";

const publicFields = ({ password, ...user }) => ({
  fullName: user.fullName,
  email: user.email,
  avatar: user.avatar,
  company: user.company,
  phone: user.phone,
  address: user.address,
  postalCode: user.postalCode,
  landmark: user.landmark,
  roleName: user.roleName,
  permissionType: user.permissionType,
});

export const profile = {
  get() {
    const u = auth.user;
    return u ? delay(publicFields(u)) : fail("Unable to load profile");
  },
};
