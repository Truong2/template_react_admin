import { TYPE_CONSTANTS } from 'constant';
import { useCallback, useEffect, useState } from 'react';
import { getImageUrl } from 'utils';
import { isZipFile } from '..';

export function useFileHandler({ field, onChange, onFileUploaded, accept, maxSize, showMessage, t }: any) {
  const [fileList, setFileList] = useState<any[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (typeof field?.value === 'string' && field.value.startsWith('http')) {
      setPreviewUrl(getImageUrl(field.value));
    }
  }, [field?.value]);

  // Cleanup object URL
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const reset = useCallback(() => {
    setFileList([]);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    onChange?.(null);
    field?.onChange?.(null);
    field?.onBlur?.(null);
  }, [previewUrl, onChange, field]);

  const handleSelectFile = useCallback(
    (file: File) => {
      const nextFile = {
        uid: (file as any).uid || `${Date.now()}`,
        name: file.name,
        status: 'done',
        originFileObj: file,
      };

      setFileList([nextFile]);

      const objectURL = URL.createObjectURL(file);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return objectURL;
      });

      onChange?.(file);
      field?.onChange?.(file);
      field?.onBlur?.(file);

      if (isZipFile(file)) onFileUploaded?.(file);
    },
    [onChange, field, onFileUploaded],
  );

  const beforeUpload = useCallback(
    (file: File) => {
      if (previewUrl) {
        return false;
      }

      const isValidType = accept
        .split(',')
        .some((ext: string) => file.type.includes(ext.replace('.', '')) || file.name.toLowerCase().endsWith(ext));

      if (!isValidType) {
        showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, t('message.E12', { field: t('common.file_format') }));
        return false;
      }

      if (file.size > maxSize) {
        showMessage(TYPE_CONSTANTS.MESSAGE.ERROR, t('message.E12', { field: t('common.file_size') }));
        return false;
      }

      handleSelectFile(file);
      return false; // Prevent default upload
    },
    [previewUrl, accept, maxSize, showMessage, t, handleSelectFile],
  );

  return { fileList, previewUrl, beforeUpload, reset, setFileList };
}
