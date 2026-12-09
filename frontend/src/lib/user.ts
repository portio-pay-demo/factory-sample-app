export interface User {
  name: string;
}

// Mock user: there is no auth yet. Swap this for a real user source later.
export const currentUser: User = { name: 'Alex' };

export function pageTitle(user: Pick<User, 'name'> | undefined = currentUser): string {
  const name = user?.name?.trim();
  return name ? `${name}'s Tasks` : 'Tasks';
}
