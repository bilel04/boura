import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule, JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import request from "supertest";
import type { App } from "supertest/types";
import { BouquetsAdminController } from "../bouquets/bouquets.controller";
import { BouquetsService } from "../bouquets/bouquets.service";
import { CategoriesAdminController } from "../categories/categories.controller";
import { CategoriesService } from "../categories/categories.service";
import { ColorsAdminController } from "../colors/colors.controller";
import { ColorsService } from "../colors/colors.service";
import { DashboardController } from "../dashboard/dashboard.controller";
import { DashboardService } from "../dashboard/dashboard.service";
import { NotificationsController } from "../notifications/notifications.controller";
import { NotificationsService } from "../notifications/notifications.service";
import { CashJournalService } from "../payments/cash-journal.service";
import { OrderPaymentsController } from "../payments/payments.controller";
import { PaymentsService } from "../payments/payments.service";
import { OrdersAdminController } from "../orders/orders.controller";
import { OrderEntryService } from "../orders/order-entry.service";
import { OrderLifecycleService } from "../orders/order-lifecycle.service";
import { OrderQueriesService } from "../orders/order-queries.service";
import { ProductsAdminController } from "../products/products.controller";
import { ProductsService } from "../products/products.service";
import { RedisService } from "../redis/redis.service";
import { SessionsService } from "./sessions.service";
import { SettingsAdminController } from "../settings/settings.controller";
import { SettingsService } from "../settings/settings.service";
import {
  ShopInfoAdminController,
  ShopInfoPublicController,
} from "../shop-info/shop-info.controller";
import { ShopInfoService } from "../shop-info/shop-info.service";
import { Role, User } from "../users/entities/user.entity";
import { Reflector } from "@nestjs/core";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { RolesGuard } from "./guards/roles.guard";
import { JwtStrategy } from "./strategies/jwt.strategy";

const adminId = randomUUID();

describe("Accès HTTP aux parcours admin", () => {
  const id = randomUUID();
  let app: INestApplication<App>;
  let admin: string;
  let florist: string;

  beforeAll(async () => {
    const secret = randomUUID();
    // Les services métier sont isolés. Les contrôleurs, la stratégie et les
    // gardes traitent les requêtes HTTP réelles de ce scénario.
    const allow = () => ({ available: true });
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret })],
      controllers: [
        BouquetsAdminController,
        CategoriesAdminController,
        ColorsAdminController,
        DashboardController,
        NotificationsController,
        OrdersAdminController,
        OrderPaymentsController,
        ProductsAdminController,
        SettingsAdminController,
        ShopInfoAdminController,
        ShopInfoPublicController,
      ],
      providers: [
        JwtAuthGuard,
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: secret }),
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: ({ where }: { where: { id: string } }) => ({
              id: where.id,
              isActive: true,
              tokenVersion: 0,
              role: where.id === adminId ? Role.ADMIN : Role.FLEURISTE,
            }),
          },
        },
        { provide: RedisService, useValue: { exists: () => false } },
        { provide: SessionsService, useValue: {} },
        { provide: BouquetsService, useValue: { findAllAdmin: allow } },
        { provide: CategoriesService, useValue: { findAll: allow } },
        { provide: ColorsService, useValue: { findAll: allow } },
        { provide: DashboardService, useValue: { getStats: allow } },
        { provide: CashJournalService, useValue: { getDailyPayments: allow } },
        { provide: NotificationsService, useValue: { inbox: allow } },
        { provide: OrderEntryService, useValue: { createDraft: allow, createWalkIn: allow, confirmDraftWithItems: allow } },
        { provide: OrderQueriesService, useValue: { findAllPaginated: allow, findOne: allow } },
        { provide: OrderLifecycleService, useValue: { updateStatus: allow } },
        {
          provide: PaymentsService,
          useValue: { recordDeposit: allow, recordPayment: allow },
        },
        {
          provide: ProductsService,
          useValue: { findAllAdmin: allow, updateStock: allow },
        },
        {
          provide: SettingsService,
          useValue: { getAdmin: allow, update: allow },
        },
        { provide: ShopInfoService, useValue: { get: allow, update: allow } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalGuards(
      module.get(JwtAuthGuard),
      new RolesGuard(new Reflector()),
    );
    await app.init();
    const jwt = module.get(JwtService);
    const token = (sub: string) =>
      jwt.sign({ sub, typ: "access", ver: 0, jti: randomUUID() });
    admin = token(adminId);
    florist = token(randomUUID());
  });

  afterAll(async () => {
    await app?.close();
  });

  const routes = [
    ["get", "/admin/dashboard/stats", 200],
    ["get", "/admin/orders", 200],
    ["post", "/admin/orders/draft", 201],
    ["post", `/admin/orders/${id}/confirm-with-items`, 201],
    ["post", `/admin/orders/${id}/payments/deposit`, 201],
    ["post", `/admin/orders/${id}/payments`, 201],
    ["get", "/admin/bouquets", 200],
    ["get", "/admin/categories", 200],
    ["get", "/admin/colors", 200],
    ["get", "/admin/products", 200],
    ["patch", `/admin/products/${id}/stock`, 200],
    ["get", "/admin/notifications/inbox", 200],
    ["get", "/admin/settings", 200],
    ["patch", "/admin/settings", 200],
    ["patch", "/admin/shop-info", 200],
  ] as const;

  it.each(routes)(
    "%s %s exige le rôle ADMIN",
    async (method, path, successStatus) => {
      const server = request(app.getHttpServer());
      await server[method](path).expect(401);
      await server[method](path)
        .set("Authorization", `Bearer ${florist}`)
        .expect(403);
      await server[method](path)
        .set("Authorization", `Bearer ${admin}`)
        .expect(successStatus);
    },
  );

  // Les services sont simulés : sans contrôle à l'entrée, la requête aboutirait
  it.each([
    ["get", "/admin/orders/stats"],
    ["get", "/admin/orders/pas-un-identifiant"],
    ["patch", "/admin/orders/pas-un-identifiant/status"],
  ] as const)("%s %s refuse un identifiant de commande mal formé", async (method, path) => {
    await request(app.getHttpServer())[method](path)
      .set("Authorization", `Bearer ${admin}`)
      .expect(400);
  });

  it("laisse les coordonnées de la vitrine accessibles sans session", async () => {
    await request(app.getHttpServer()).get("/shop-info").expect(200);
  });
});
