import { currentUser, pageTitle } from '../../src/lib/user';

describe('pageTitle', () => {
  it('uses the mocked current user by default', () => {
    expect(currentUser.name).toBe('Alex');
    expect(pageTitle()).toBe("Alex's Tasks");
  });

  it('personalizes with the given name', () => {
    expect(pageTitle({ name: 'Sam' })).toBe("Sam's Tasks");
  });

  it('falls back to "Tasks" when the name is empty or missing', () => {
    expect(pageTitle({ name: '' })).toBe('Tasks');
    expect(pageTitle({ name: '   ' })).toBe('Tasks');
    expect(pageTitle({} as { name: string })).toBe('Tasks');
  });
});
