import { usageMessage } from './usage';

const version = __PACKAGE_VERSION__;

interface PreflightArguments {
	failOn?: string;
	help?: boolean;
	onlyAllow?: string;
	onlyAllowExact?: string;
	version?: boolean;
}

interface PreflightInput {
	parsedArgs: PreflightArguments;
	unknownArgs: string[];
}

export const exitProcessOrWarnIfNeeded = ({ unknownArgs, parsedArgs }: PreflightInput): void => {
	if (unknownArgs.length) {
		console.error(`license-checker@${version}`, '\n');
		console.error(
			`Error: Unknown option${unknownArgs.length > 1 ? 's' : ''}: ${unknownArgs
				.map(unknownArg => `'${unknownArg}'`)
				.join(', ')}`
		);
		console.error('       Possibly a typo?', '\n');
		console.error(usageMessage, '\n');

		process.exit(1);
	}

	if (parsedArgs.help) {
		console.log(`license-checker@${version}`);
		console.log(usageMessage, '\n');

		process.exit(0);
	}

	if (parsedArgs.version) {
		console.error(version);

		process.exit(1);
	}

	if (parsedArgs.failOn && parsedArgs.onlyAllow) {
		console.error('Error: --failOn and --onlyAllow can not be used at the same time. Choose one or the other.');

		process.exit(1);
	}

	const hasFailArgs = parsedArgs.failOn ?? parsedArgs.onlyAllow ?? parsedArgs.onlyAllowExact;

	if (hasFailArgs && hasFailArgs.indexOf(',') >= 0) {
		const argName = parsedArgs.failOn ? 'failOn' : parsedArgs.onlyAllow ? 'onlyAllow' : 'onlyAllowExact';
		console.warn(
			`Warning: The --${argName} argument takes semicolons as delimeters instead of commas (some license names can contain commas)`
		);
	}
};
