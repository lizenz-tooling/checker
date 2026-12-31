import { describe, expect, it } from 'vitest';
import {
	checkForFailOn,
	checkForOnlyAllow,
	getLicenseMatch,
	getLicensePolicy,
	throwIfLicensePolicyFails,
} from '../../src/policies/license-policy';

describe('getLicensePolicy', () => {
	it('parses failOn policies and keeps failOn precedence over onlyAllow', () => {
		expect(getLicensePolicy({ failOn: 'MIT; ISC', onlyAllow: 'BSD' })).toEqual({
			failOnLicenses: ['MIT', 'ISC'],
			onlyAllowLicenses: [],
		});
	});

	it('parses onlyAllow policies when no failOn policy is present', () => {
		expect(getLicensePolicy({ onlyAllow: 'MIT; ISC' })).toEqual({
			failOnLicenses: [],
			onlyAllowLicenses: ['MIT', 'ISC'],
		});
	});
});

describe('license policy checks', () => {
	it('throws on failOn matches', () => {
		expect(() => checkForFailOn('MIT', ['MIT'])).toThrow(/--failOn flag: "MIT"/);
	});

	it('throws when onlyAllow does not match', () => {
		expect(() => checkForOnlyAllow('Apache-2.0', 'pkg@1.0.0', ['MIT'])).toThrow(/not permitted/);
	});

	it('allows licenses matching onlyAllow', () => {
		expect(() => checkForOnlyAllow('ISC', 'pkg@1.0.0', ['ISC'])).not.toThrow();
	});

	it('checks a package policy wrapper', () => {
		expect(() =>
			throwIfLicensePolicyFails({
				currentLicense: 'MIT',
				failOnLicenses: ['MIT'],
				onlyAllowLicenses: [],
				packageName: 'pkg@1.0.0',
			})
		).toThrow(/--failOn flag/);
	});
});

describe('onlyAllowExact', () => {
	const check = (currentLicense: string | string[] | null, onlyAllowExact = 'MIT; ISC') =>
		throwIfLicensePolicyFails({
			...getLicensePolicy({ onlyAllowExact }),
			currentLicense,
			packageName: 'pkg@1.0.0',
		});

	it.each(['MIT', 'ISC'])('accepts the full entry %s', license => {
		expect(() => check(license)).not.toThrow();
	});

	it.each([
		'mit',
		'MIT*',
		'MIT-0',
		'LicenseRef-MITNC-1.0',
		'LicenseRef-MITNC-1.0*',
		'Apache-2.0',
		'(MIT OR ISC)',
		'(MIT AND GPL-3.0-only)',
		'Custom: LICENSE',
		'UNKNOWN',
		'UNLICENSED',
	])('rejects %s when only MIT and ISC are allowed', license => {
		expect(() => check(license)).toThrow(/pkg@1\.0\.0.*--onlyAllowExact/);
	});

	it.each(['LicenseRef-MITNC-1.0', '(MIT OR ISC)', 'MIT*'])('accepts an explicitly listed %s', license => {
		expect(() => check(license, `MIT; ${license}`)).not.toThrow();
	});

	it('requires every license in a nonempty array to match', () => {
		expect(() => check(['MIT', 'ISC'])).not.toThrow();
		expect(() => check(['MIT', 'GPL-3.0-only'])).toThrow(/--onlyAllowExact/);
		expect(() => check([])).toThrow(/--onlyAllowExact/);
		expect(() => check(null)).toThrow(/--onlyAllowExact/);
	});

	it('keeps legacy substring and array matching', () => {
		expect(() => checkForOnlyAllow('MIT', 'pkg', ['IT'])).not.toThrow();
		expect(() => checkForOnlyAllow(['MIT', 'ISC'], 'pkg', ['MIT'])).not.toThrow();
		expect(() => checkForOnlyAllow(['MIT', 'ISC'], 'pkg', ['IT'])).toThrow(/--onlyAllow/);
	});

	it.each(['', '  ', ' ; ; '])('rejects an empty list %j', onlyAllowExact => {
		expect(() => getLicensePolicy({ onlyAllowExact })).toThrow(/at least one license/);
	});

	it.each(['onlyAllow', 'failOn'])('rejects combining exact matching with %s', option => {
		expect(() => getLicensePolicy({ onlyAllowExact: 'MIT', [option]: 'ISC' })).toThrow(/cannot be combined/);
	});
});

describe('getLicenseMatch', () => {
	it('matches BSD shorthand against SPDX BSD variants', () => {
		expect(getLicenseMatch(['BSD-3-Clause'], ['BSD'])).toEqual({ hasUnknownLicense: false, match: true });
	});

	it('marks unknown licenses without treating them as a compare match', () => {
		expect(getLicenseMatch(['UNKNOWN'], ['MIT'])).toEqual({ hasUnknownLicense: true, match: false });
	});
});
