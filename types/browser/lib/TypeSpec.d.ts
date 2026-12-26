/**
 * @file Type specification and validation utilities.
 * Provides TypeSpec class for parsing and validating complex type specifications
 * including arrays, unions, and options.
 */
export type TypeMatchOptions = {
    /**
     * - Permit a spec of {@link Data.emptyableTypes} to be empty
     */
    allowEmpty?: boolean;
};
export type TypeSpecEntry = {
    /**
     * - The capitalised type name (e.g., "String")
     */
    typeName: string;
    /**
     * - Whether the entry is an array type
     */
    array: boolean;
    /**
     * - The group number for an entry of a mixed array group such as "(string|number)[]", otherwise false
     */
    mixed: number | false;
};
/**
 * A single parsed entry of a type specification.
 *
 * @typedef {object} TypeSpecEntry
 * @property {string} typeName - The capitalised type name (e.g., "String")
 * @property {boolean} array - Whether the entry is an array type
 * @property {number|false} mixed - The group number for an entry of a mixed array group such as "(string|number)[]", otherwise false
 */
/**
 * Type specification class for parsing and validating complex type definitions.
 * Supports union types, array types, and validation options.
 */
export default class TypeSpec {
    #private;
    specs: any;
    length: any;
    stringRepresentation: string;
    /**
     * Creates a new TypeSpec instance.
     *
     * @param {string} string - The type specification string (e.g., "string|number", "object[]")
     */
    constructor(string: string);
    /**
     * Returns a string representation of the type specification.
     *
     * @returns {string} The type specification as a string (e.g., "string|number[]")
     */
    toString(): string;
    /**
     * Returns a JSON representation of the TypeSpec.
     *
     * @returns {unknown} Object containing specs, length, and string representation
     */
    toJSON(): unknown;
    /**
     * Executes a provided function once for each type specification.
     *
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => void} callback - Function to execute for each spec
     */
    forEach(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => void): void;
    /**
     * Tests whether all type specifications pass the provided test function.
     *
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown} callback - Function to test each spec
     * @returns {boolean} True if all specs pass the test
     */
    every(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown): boolean;
    /**
     * Tests whether at least one type specification passes the provided test function.
     *
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown} callback - Function to test each spec
     * @returns {boolean} True if at least one spec passes the test
     */
    some(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown): boolean;
    /**
     * Creates a new array with all type specifications that pass the provided test function.
     *
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown} callback - Function to test each spec
     * @returns {Array<TypeSpecEntry>} New array with filtered specs
     */
    filter(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown): Array<TypeSpecEntry>;
    /**
     * Creates a new array populated with the results of calling the provided function on every spec.
     *
     * @template T
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => T} callback - Function to call on each spec
     * @returns {Array<T>} New array with mapped values
     */
    map<T>(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => T): Array<T>;
    /**
     * Executes a reducer function on each spec, resulting in a single output value.
     *
     * @template T
     * @param {(accumulator: T, spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => T} callback - Function to execute on each spec
     * @param {T} initialValue - Initial value for the accumulator
     * @returns {T} The final accumulated value
     */
    reduce<T>(callback: (accumulator: T, spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => T, initialValue: T): T;
    /**
     * Returns the first type specification that satisfies the provided testing function.
     *
     * @param {(spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown} callback - Function to test each spec
     * @returns {TypeSpecEntry|undefined} The first spec that matches, or undefined
     */
    find(callback: (spec: TypeSpecEntry, index: number, specs: ReadonlyArray<TypeSpecEntry>) => unknown): TypeSpecEntry | undefined;
    /**
     * Tests whether a value matches any of the type specifications.
     * Handles array types, union types, and empty value validation.
     *
     * @param {unknown} value - The value to test against the type specifications
     * @param {TypeMatchOptions} [options] - Validation options
     * @returns {boolean} True if the value matches any type specification
     */
    matches(value: unknown, options?: TypeMatchOptions): boolean;
    /**
     * Options that can be passed to {@link TypeSpec.match}
     *
     * @typedef {object} TypeMatchOptions
     * @property {boolean} [allowEmpty=true] - Permit a spec of {@link Data.emptyableTypes} to be empty
     */
    /**
     * Returns matching type specifications for a value.
     *
     * @param {unknown} value - The value to test against the type specifications
     * @param {TypeMatchOptions} [options] - Validation options
     * @returns {Array<object>} Array of matching type specifications
     */
    match(value: unknown, { allowEmpty, }?: TypeMatchOptions): Array<object>;
}
//# sourceMappingURL=TypeSpec.d.ts.map