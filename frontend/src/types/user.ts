export interface User {
  _id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  avatarId?: string | null;
  lastSeen?: string | null;
  bio?: string;
  phone?: string;
  createdAt?: string;
  updatedAt?: string;
}
