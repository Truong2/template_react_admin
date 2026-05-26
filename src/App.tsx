import { RouterProvider } from 'react-router-dom';

import { MessageProvider } from 'components/Message';
import { router } from 'routes';

const App = () => (
  <MessageProvider>
    <RouterProvider router={router} />
  </MessageProvider>
);

export default App;
