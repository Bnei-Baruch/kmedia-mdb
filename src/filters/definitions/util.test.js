import { createFilterDefinition, extendDefinition } from './util';

describe('filter definitions', () => {
  it('a name is required', () => {
    expect(() => createFilterDefinition({ queryKey: 'x' })).toThrow('filter must have a name');
  });

  it('defaults: the url key is the name, values pass through, no api param', () => {
    const def = createFilterDefinition({ name: 'n' });
    expect(def.queryKey).toBe('n');
    expect(def.valueToQuery('v')).toBe('v');
    expect(def.queryToValue('v')).toBe('v');
    expect(def.valueToTagLabel('v')).toBe('v');
    expect(def.valueToApiParam('v')).toBeNull();
  });

  it('a definition can extend another', () => {
    const base = createFilterDefinition({ name: 'base', valueToApiParam: v => ({ b: v }) });
    const def  = extendDefinition(base, { name: 'child', queryKey: 'c' });
    expect(def.queryKey).toBe('c');
    expect(def.valueToApiParam(1)).toEqual({ b: 1 });
  });
});
