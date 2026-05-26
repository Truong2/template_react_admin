// contexts/MessageContext.tsx
import React, { createContext, useContext, type ReactNode } from 'react';
import { message } from 'antd';
import i18n from 'i18n/i18n';
import type { NoticeType } from 'antd/es/message/interface';

interface MessageContextType {
  showMessage: (msgType: NoticeType, msgContent: string | ReactNode, objValue?: any) => void;
}

const MessageContext = createContext<MessageContextType | undefined>(undefined);

export const MessageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [messageApi, contextHolder] = message.useMessage();

  const showMessage = (msgType: NoticeType, msgContent: string | ReactNode, objValue?: any) => {
    if (typeof document === 'undefined') {
      return;
    }

    let fieldMsg;
    if (objValue) {
      const key = (Object.keys(objValue) || [])[0];
      const val = objValue[key];
      fieldMsg = {
        [key]: i18n.t(val),
      };
    }

    if (msgContent) {
      const content = typeof msgContent === 'string' ? i18n.t(msgContent, fieldMsg) : msgContent;
      messageApi.open({
        type: msgType,
        content: content,
        duration: 3,
      });
    }
  };

  return (
    <MessageContext.Provider value={{ showMessage }}>
      {contextHolder}
      {children}
    </MessageContext.Provider>
  );
};

export const useMessage = () => {
  const context = useContext(MessageContext);
  if (!context) {
    throw new Error('useMessage must be used within MessageProvider');
  }
  return context;
};

// Default export for backward compatibility
export default function showMessage(msgType: NoticeType, msgContent: string | ReactNode, objValue?: any) {
  if (typeof document === 'undefined') {
    return;
  }

  let fieldMsg;
  if (objValue) {
    const key = (Object.keys(objValue) || [])[0];
    const val = objValue[key];
    fieldMsg = {
      [key]: i18n.t(val),
    };
  }

  if (msgContent) {
    const content = typeof msgContent === 'string' ? i18n.t(msgContent, fieldMsg) : msgContent;
    message.open({
      type: msgType,
      content: content,
      duration: 3,
    });
  }
}
