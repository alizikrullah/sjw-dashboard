import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/auth.routes';
import clientsRoutes from './routes/clients.routes';
import clientContactsRoutes from './routes/clientContacts.routes';
import workOrdersRoutes from './routes/workOrders.routes';
import employeesRoutes from './routes/employees.routes';
import inventoryRoutes from './routes/inventory.routes';
import inventoryMovementsRoutes from './routes/inventoryMovements.routes';
import invoicesRoutes from './routes/invoices.routes';
import documentsRoutes from './routes/documents.routes';
import dashboardRoutes from './routes/dashboard.routes';
import usersRoutes from './routes/users.routes';
import rolesRoutes from './routes/roles.routes';
import attendanceRoutes from './routes/attendance.routes';
import overtimeRoutes from './routes/overtime.routes';
import financeRoutes from './routes/finance.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json());
  app.use(morgan('dev'));

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'sjw-dashboard-backend' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/client-contacts', clientContactsRoutes);
  app.use('/api/work-orders', workOrdersRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/inventory-movements', inventoryMovementsRoutes);
  app.use('/api/invoices', invoicesRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/roles', rolesRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/overtime', overtimeRoutes);
  app.use('/api/finance', financeRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
