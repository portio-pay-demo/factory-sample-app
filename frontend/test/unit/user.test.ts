import { currentUser, greeting, pageTitle } from '../../src/lib/user';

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

describe('greeting', () => {
  it('greets simon by default', () => {
    expect(greeting()).toBe('Hello, simon');
  });

  it('greets the given name, trimmed', () => {
    expect(greeting('Sam')).toBe('Hello, Sam');
    expect(greeting('  Sam  ')).toBe('Hello, Sam');
  });

  it('renders just "Hello" for an empty or blank name', () => {
    expect(greeting('')).toBe('Hello');
    expect(greeting('   ')).toBe('Hello');
  });
});
