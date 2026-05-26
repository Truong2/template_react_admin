import { Input } from 'antd';
import React, { useMemo, useState } from 'react';
import * as Icons from 'resources/icons';

const IconsPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedIcon, setCopiedIcon] = useState<string | null>(null);

  // Lấy tất cả các icon từ file index.ts
  const allIcons = useMemo(() => {
    return Object.entries(Icons).map(([name, Component]) => ({
      name,
      Component,
    }));
  }, []);

  // Lọc icon dựa trên từ khóa tìm kiếm
  const filteredIcons = useMemo(() => {
    if (!searchTerm) return allIcons;

    return allIcons.filter((icon) => icon.name.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [allIcons, searchTerm]);

  // Handle copy icon name
  const handleCopyIcon = (name: string) => {
    navigator.clipboard
      .writeText(name)
      .then(() => {
        setCopiedIcon(name);
        setTimeout(() => setCopiedIcon(null), 2000); // Reset after 2 seconds
      })
      .catch((err) => {
        console.error('Failed to copy: ', err);
      });
  };

  return (
    <div className='container mx-auto px-[4px] py-[8px]'>
      <h1 className='text-3xl font-bold mb-[6px] text-gray-800'>Icon Library</h1>

      <div className='mb-[8px]'>
        <Input
          type='text'
          placeholder='Search icons...'
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className='w-full max-w-md border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500'
        />
      </div>

      <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4'>
        {filteredIcons.map(({ name, Component }) => (
          <div
            key={name}
            className='flex flex-col items-center p-[4px] border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-white cursor-pointer relative'
            onClick={() => handleCopyIcon(name)}
          >
            <div className='text-3xl mb-[2px] text-gray-700'>
              <Component />
            </div>
            <p className='text-sm text-gray-600 text-center truncate w-full'>{name}</p>
            {copiedIcon === name && (
              <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-70 rounded-lg'>
                <span className='text-white font-medium'>Copied!</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default IconsPage;
