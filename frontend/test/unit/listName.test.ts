import {
  LIST_NAME_STORAGE_KEY,
  MAX_LIST_NAME_LENGTH,
  defaultListName,
  loadListName,
  normalizeListName,
  saveListName,
} from '../../src/lib/listName';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('listName', () => {
  it('defaults to "Alex\'s Tasks"', () => {
    expect(defaultListName()).toBe("Alex's Tasks");
    expect(loadListName()).toBe("Alex's Tasks");
  });

  it('trims and caps the name, and falls back to the default when empty', () => {
    expect(normalizeListName('  Groceries  ')).toBe('Groceries');
    expect(normalizeListName('x'.repeat(100))).toBe('x'.repeat(MAX_LIST_NAME_LENGTH));
    expect(normalizeListName('')).toBe("Alex's Tasks");
    expect(normalizeListName('   ')).toBe("Alex's Tasks");
  });

  it('saves and loads a name', () => {
    expect(saveListName('  Work  ')).toBe('Work');
    expect(localStorage.getItem(LIST_NAME_STORAGE_KEY)).toBe('Work');
    expect(loadListName()).toBe('Work');
  });

  it('resets to the default when saving an empty name', () => {
    saveListName('Work');
    expect(saveListName('  ')).toBe("Alex's Tasks");
    expect(localStorage.getItem(LIST_NAME_STORAGE_KEY)).toBeNull();
    expect(loadListName()).toBe("Alex's Tasks");
  });

  it('ignores a blank stored value', () => {
    localStorage.setItem(LIST_NAME_STORAGE_KEY, '   ');
    expect(loadListName()).toBe("Alex's Tasks");
  });

  it('does not throw when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(loadListName()).toBe("Alex's Tasks");
    expect(saveListName('Work')).toBe('Work');
    expect(saveListName('')).toBe("Alex's Tasks");
  });
});
