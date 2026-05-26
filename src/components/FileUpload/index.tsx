import type { UploadProps } from 'antd';
import { Upload, message } from 'antd';
import cx from 'classnames';
import Button from 'components/Button';
import { useMessage } from 'components/Message';
import { useMemo, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { IconDelete, IconEye, IconFolder, IconUpload } from 'resources/icons';
import styles from './FileUpload.module.scss';
import { useFileHandler } from './hooks/useFileHandler';

const { Dragger } = Upload;

// --- Utility
export const isZipFile = (file: File) => file.type === 'application/zip' || file.name.toLowerCase().endsWith('.zip');

export const formatFileSize = (bytes: number): string => {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
};

interface FileUploadProps {
  label?: string;
  field?: any;
  className?: string;
  description?: string;
  accept?: string;
  maxSize?: number;
  onChange?: (file: File | null) => void;
  onFileUploaded?: (file: File) => void;
  value?: File | null;
  width?: string | number;
  height?: string | number;
}

const FileUpload: FC<FileUploadProps> = ({
  label,
  field,
  className,
  description,
  accept = '.jpg,.jpeg,.png,.svg,.zip',
  maxSize = 4 * 1024 * 1024,
  onChange,
  onFileUploaded,
  width,
  height,
}) => {
  const { t } = useTranslation();
  const { showMessage } = useMessage();

  const { fileList, previewUrl, beforeUpload, reset } = useFileHandler({
    label,
    field,
    onChange,
    onFileUploaded,
    accept,
    maxSize,
    showMessage,
    t,
  });

  const uploadProps = useMemo<UploadProps>(
    () => ({
      name: 'file',
      multiple: false,
      maxCount: 1,
      accept,
      showUploadList: false,
      openFileDialogOnClick: !previewUrl,
      beforeUpload,
      fileList,
      onRemove: () => {
        reset();
        return true;
      },
      onChange: (info) => {
        const { file } = info;
        if (file.status === 'error') {
          message.error(`${file.name} upload failed.`);
          reset();
        }
      },
    }),
    [accept, beforeUpload, fileList, previewUrl, reset],
  );

  // --- UI Render
  const renderZipFile = (file: any) => (
    <div className='w-full flex justify-between items-center p-3 bg-gray-50 border border-gray-200 rounded-md gap-3 shadow-sm'>
      <div className='flex items-center gap-3'>
        <IconFolder className='w-6 h-6' />
        <div className='flex flex-col items-start flex-1'>
          <div
            className='subtitle-13 text-neutral900 truncate lg:max-w-[700px] 2xl:max-w-[1000px] xl:max-w-[800px] 3xl:max-w-[1200px]'
            title={file.name}
          >
            {file.name}
          </div>
          <div className='content-12 text-neutral800'>{formatFileSize(file.originFileObj?.size || 0)}</div>
        </div>
      </div>
      <Button
        variant='icon'
        icon={<IconDelete className='w-5 h-5 text-red!' />}
        className='w-6 h-6 p-0 bg-transparent hover:bg-red-50 rounded'
        onClick={(e) => {
          e.stopPropagation();
          reset();
        }}
      />
    </div>
  );

  const renderImageFile = (url: string) => (
    <div className='relative group'>
      <img
        src={url}
        alt='preview'
        className='object-cover rounded-md border'
        style={{
          width: width || '100px',
          height: height || 'auto',
        }}
      />
      <div className='absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 rounded-md'>
        <Button
          variant='icon'
          icon={<IconEye className='icon-white-20' />}
          onClick={(e) => {
            e.stopPropagation();
            window.open(url, '_blank');
          }}
          className='flex items-center justify-center rounded-full hover:text-black! bg-transparent!'
        />
        <Button
          variant='icon'
          icon={<IconDelete className='icon-white-20' />}
          onClick={reset}
          className='flex items-center justify-center rounded-full hover:text-black! bg-transparent!'
        />
      </div>
    </div>
  );

  const renderUploadPlaceholder = () => (
    <>
      <IconUpload className='text-gray-500 text-xl mb-16' />
      <p className='content-13 text-neutral800'>{t('common.drag_and_drop_file_or')}</p>
      <p className='content-13 text-primary'>{t('common.upload_from_your_device')}</p>
    </>
  );

  const currentFile = fileList[0];
  const isZip = currentFile && isZipFile(currentFile.originFileObj);

  return (
    <div className={cx(styles.fileUploadWrapper, className)}>
      <Dragger {...uploadProps} className={styles.fileUploadDragger}>
        {previewUrl ? (isZip ? renderZipFile(currentFile) : renderImageFile(previewUrl)) : renderUploadPlaceholder()}
      </Dragger>
      {description && <div className='text-xs text-gray-500 mt-2'>{description}</div>}
    </div>
  );
};

export default FileUpload;
