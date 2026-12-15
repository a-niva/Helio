import type { BackupFile } from './format';

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export async function shareOrDownload(file: BackupFile): Promise<ShareOutcome> {
	const nav = typeof navigator === 'undefined' ? undefined : navigator;
	const f = new File([file.blob], file.filename, { type: 'application/json' });
	if (nav && typeof nav.canShare === 'function' && typeof nav.share === 'function') {
		let can: boolean;
		try {
			can = nav.canShare({ files: [f] });
		} catch {
			can = false;
		}
		if (can) {
			try {
				await nav.share({ files: [f], title: file.filename });
				return 'shared';
			} catch (err) {
				if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
				if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
				// Any other failure: fall back to a download.
			}
		}
	}
	const url = URL.createObjectURL(file.blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = file.filename;
	a.style.display = 'none';
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return 'downloaded';
}
