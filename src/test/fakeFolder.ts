/** A folder on disk, as far as automatic backups use one. */
export function fakeFolder(name: string, contents: Record<string, string> = {}) {
  const files = new Map(Object.entries(contents));
  const check = () => {
    if (folder.broken) throw new DOMException('', 'NotFoundError');
  };
  const folder = {
    files,
    permission: 'granted' as PermissionState,
    broken: false,
    handle: {
      name,
      isSameEntry: async (other: unknown) => other === folder.handle,
      queryPermission: async () => folder.permission,
      requestPermission: async () => (folder.permission = 'granted'),
      async getFileHandle(file: string, { create = false } = {}) {
        check();
        if (!files.has(file)) {
          if (!create) throw new DOMException('', 'NotFoundError');
          files.set(file, '');
        }
        return {
          createWritable: async () => {
            let text = '';
            return { write: async (more: string) => void (text += more), close: async () => void files.set(file, text) };
          },
        };
      },
      async removeEntry(file: string) {
        check();
        if (!files.delete(file)) throw new DOMException('', 'NotFoundError');
      },
    } as unknown as FileSystemDirectoryHandle,
  };
  return folder;
}
