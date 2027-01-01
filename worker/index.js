// Route table used by api/router.js: which handler serves each /api address.
import config from '../api/config.js';
import health from '../api/health.js';
import reports from '../api/reports.js';
import propertyList from '../api/properties/list.js';
import propertyCreate from '../api/properties/create.js';
import propertyUpdate from '../api/properties/update.js';
import propertyDelete from '../api/properties/delete.js';
import propertySaved from '../api/properties/saved.js';
import propertyUpload from '../api/uploads/property.js';
import conversations from '../api/messages/conversations.js';
import messageList from '../api/messages/list.js';
import messageSend from '../api/messages/send.js';
import messageActions from '../api/messages/actions.js';
import messageAttachment from '../api/messages/attachment.js';
import viewingList from '../api/viewings/list.js';
import viewingCreate from '../api/viewings/create.js';
import viewingCancel from '../api/viewings/cancel.js';
import viewingRespond from '../api/viewings/respond.js';
import profileGet from '../api/profile/get.js';
import profileUpdate from '../api/profile/update.js';

export const routes = new Map([
  ['/api/config', config],
  ['/api/health', health],
  ['/api/reports', reports],
  ['/api/properties/list', propertyList],
  ['/api/properties/create', propertyCreate],
  ['/api/properties/update', propertyUpdate],
  ['/api/properties/delete', propertyDelete],
  ['/api/properties/saved', propertySaved],
  ['/api/uploads/property', propertyUpload],
  ['/api/messages/conversations', conversations],
  ['/api/messages/list', messageList],
  ['/api/messages/send', messageSend],
  ['/api/messages/actions', messageActions],
  ['/api/messages/attachment', messageAttachment],
  ['/api/viewings/list', viewingList],
  ['/api/viewings/create', viewingCreate],
  ['/api/viewings/cancel', viewingCancel],
  ['/api/viewings/respond', viewingRespond],
  ['/api/profile/get', profileGet],
  ['/api/profile/update', profileUpdate]
]);
