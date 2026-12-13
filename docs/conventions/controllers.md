# Controllers, Routes, DTOs

## Module shape (`src/core/Modules/<Plural>/v1/`)

A module is versioned and plural: `src/core/Modules/Users/v1/` for the `user` domain. It always has exactly these files: `routes.ts`, `service.ts`, `controller.ts`, `dto.ts`, `docs.ts`, `types.d.ts`. Generate the skeleton with `npm run make:module <name>` rather than hand-rolling it — but check the generated `dto.ts` naming (see "Known generator bug" below) before building on top of it.

## Controllers

Controllers are thin HTTP adapters. One exported async function per endpoint.

```ts
export const getUser = async (
  req: Request<Params, ResBody, ReqBody, Query>,
  res: Response,
  next: NextFunction,
) => { ... }
```

Type the `Params`, `ResBody`, and `ReqBody` generics with the route's real DTO types, not `object` placeholders: `Request<Params, ResBody, ReqBody>`.

**Don't fill in the `Query` generic position.** Typing it explicitly (`Request<Params, ResBody, ReqBody, MyQueryDTO>`) breaks Express's own `RequestHandler` overload resolution — Express expects `Query` to stay assignable to its internal `ParsedQs`, and a plain object type like `{ page: number; limit: number }` isn't, so `router.get(path, validate(schema), controller)` fails to type-check with an overload-mismatch error pointing at `query`.

Instead, leave `Request<Params, ResBody, ReqBody>` with no fourth generic (query stays the Express default), and cast at the point of use inside the controller:

```ts
export async function listCustomerApiKeys(
  req: Request<object, object, object>,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await apiKeyService.listKeys({
      memberId: req.user!.id,
      query: req.query as unknown as CustomerListApiKeysQueryDTO["page"],
      limit: req.query.limit as unknown as CustomerListApiKeysQueryDTO["limit"],
    });
    ...
```

Each query field gets its own `as unknown as <QueryDTO>["field"]` cast where it's actually read, rather than one cast on the whole `req.query` object. The DTO type itself still comes from the Zod schema as usual (`z.infer`) — only its use in the `Request<>` generic changes.

A controller does exactly three things:

1. Passes already-validated `req.body` / `req.query` / `req.params` (plus `req.user` when authenticated) to **one** service method.
2. Responds with `res.status(HTTP_STATUS.<CODE>).json({ success: true, message, data })`.
3. `catch (error) { next(error) }`.

No business logic, no repository access, no DB or messaging calls, no manual validation, no try/catch beyond forwarding to `next`. Status codes always come from `HTTP_STATUS`, never numeric literals. The response envelope is always `{ success, message, data }`.

## DTOs and validation

- DTO types are `z.infer<typeof schema>`, never hand-written interfaces.
- Validation happens in **routes**, via the shared `validate(schema, target?)` middleware (`global/middlewares/validator.ts`; target defaults to `"body"`, also takes `"query"` / `"params"`): `router.post(path, validate(schema), controller)`.
- Never re-validate inside the controller. Never create a per-module validator — there is one global `validate` middleware for the whole app.

## Services

- `@injectable()` class, one business method per concern, constructor deps `@inject()`-decorated per `di.md`.
- Resolved once per module as a singleton, default-exported: `const authService = container.resolve(AuthService); export default authService;`
