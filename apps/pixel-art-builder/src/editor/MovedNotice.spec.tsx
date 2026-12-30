import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../i18n/config';
import { LocalPixelLibrary } from '../storage/localLibrary';
import { MemoryStorage } from '../test/memoryStorage';
import { createPixelDocument } from '../domain';
import MovedNotice from './MovedNotice';

const MOVED = { to: 'https://pixel-art-builder.jnyeholt.io/', stopDate: '2027-03-30' };

/** Records the files the page downloads, and returns their names and contents. */
function recordDownloads(): { names: string[]; blobs: Blob[] } {
  const names: string[] = [];
  const blobs: Blob[] = [];
  URL.createObjectURL = vi.fn((value: Blob | MediaSource) => {
    blobs.push(value as Blob);
    return 'blob:backup';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { names, blobs };
}

afterEach(async () => {
  await act(() => i18n.changeLanguage('en'));
  vi.restoreAllMocks();
});

describe('MovedNotice', () => {
  test('links to the new address, without redirecting, and gives the stop date', () => {
    render(<MovedNotice moved={MOVED} storage={new MemoryStorage()} />);

    const notice = screen.getByRole('complementary', {
      name: 'Pixel Art Builder has moved to pixel-art-builder.jnyeholt.io.',
    });
    const link = within(notice).getByRole('link', { name: 'pixel-art-builder.jnyeholt.io' });
    expect(link).toHaveAttribute('href', MOVED.to);
    expect(link.querySelector('bdi')).toHaveAttribute('translate', 'no');
    expect(notice).toHaveTextContent(
      'Your artwork stays in this browser, at this address. To keep it, back it up here and ' +
        'restore it at the new address. This address stops serving the app on March 30, 2027.',
    );
  });

  test('backs up everything saved here and names the file', async () => {
    const storage = new MemoryStorage();
    const saved = new LocalPixelLibrary(storage).save(
      createPixelDocument({ id: 'moved-cat-001', name: 'Moved cat' }),
      null,
    );
    if (!saved.ok) throw new Error(saved.error);
    const { names, blobs } = recordDownloads();
    render(<MovedNotice moved={MOVED} storage={storage} />);

    await userEvent.click(screen.getByRole('button', { name: 'Back up your artwork' }));

    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/^pixel-art-builder-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const file = JSON.parse(await blobs[0].text());
    expect(file.data.artworks.map((entry: any) => entry.document.name)).toStrictEqual([
      'Moved cat',
    ]);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(`Backup downloaded as ${names[0]}.`);
    expect(within(status).getByText(names[0])).toHaveAttribute('translate', 'no');
  });

  test('has no backup button when the browser blocks storage', () => {
    render(<MovedNotice moved={MOVED} />);

    expect(screen.getByRole('complementary')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('follows the language, formatting the date for it', async () => {
    render(<MovedNotice moved={MOVED} storage={new MemoryStorage()} />);

    await act(() => i18n.changeLanguage('es'));

    expect(
      screen.getByRole('complementary', {
        name: 'El Creador de pixel art se ha mudado a pixel-art-builder.jnyeholt.io.',
      }),
    ).toHaveTextContent('30 de marzo de 2027');
    expect(screen.getByRole('button', { name: 'Copiar tus obras' })).toBeInTheDocument();
  });
});
