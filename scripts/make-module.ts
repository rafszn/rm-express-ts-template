/// <reference types="node" />

import fs from "fs";
import path from "path";

const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

const pluralize = (value: string) => {
  if (value.endsWith("s")) return value;
  if (value.endsWith("y")) return `${value.slice(0, -1)}ies`;
  return `${value}s`;
};

const entityArg = process.argv[2];

if (!entityArg) {
  console.error("❌ Please provide a module name");
  console.error("Example: npm run make:module user");
  process.exit(1);
}

const entityName = entityArg.toLowerCase();
const EntityName = capitalize(entityName);
const EntitiesName = capitalize(pluralize(entityName));

const rootDir = process.cwd();
const entitiesDir = path.join(rootDir, "src", "core", "Modules");
const entityDir = path.join(entitiesDir, EntitiesName, "v1");

if (fs.existsSync(entityDir)) {
  console.error(`❌ Module "${EntitiesName}" already exists`);
  process.exit(1);
}

const routesTemplate = `import { Router } from "express";
import { get${EntityName} } from "./controller.js";
import { create${EntityName}Schema } from "./dto.js";
import { validate } from "../../../../global/middlewares/validator.js";

const router = Router();

router.get("/", validate(create${EntityName}Schema), get${EntityName});

export default router;
`;

const serviceTemplate = `import { container, inject, injectable } from "tsyringe";
import { MINUTE } from "../../../../global/constants/time.js";
import { IOCTokens } from "../../../../global/constants/ioc-tokens.js";
import { CacheService } from "../../../infrastructure/Cache/contracts/cache.contract.js";

@injectable()
class ${EntityName}Service {
 private readonly ${entityName}CachePrefix = "myapp:${entityName}";

 constructor(
   @inject(IOCTokens.CacheService)
   private readonly cache: CacheService,
 ) {}

 async create${EntityName} () {
   const cacheKey = this.cache.createKey(this.${entityName}CachePrefix);
   return this.cache.getOrSet(
      cacheKey,
      async () => ({
        module: "${EntityName}",
        status: "ready",
      }),
      5 * MINUTE,
    );
  }
};

const ${entityName}Service = container.resolve(${EntityName}Service);
export default ${entityName}Service;
`;

const controllerTemplate = `import ${entityName}Service from "./service.js"
import { Request, Response, NextFunction } from "express";
import { HTTP_STATUS } from "../../../../global/constants/http-status-codes.js";

export const get${EntityName} = async (
  req: Request<object, object, object>,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = await ${entityName}Service.create${EntityName}()

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "${entityName} creation successful",
      data,
    });
  } catch (error) {
    next(error);
  }
};
`;

const dtoTemplate = `import { z } from "zod";

export const create${EntityName}Schema = z.object({
  type: z.string().min(2, "type is required"),
});

export type Create${EntityName}DTO = z.infer<typeof create${EntityName}Schema>;
`;

const docsTemplate = `import { errorResponse } from "../../../../docs/shared.js";
import type { OpenApiDocFragment } from "../../../../docs/shared.js";

export const ${entityName}OpenApiDoc: OpenApiDocFragment = {
  tags: [
    {
      name: "${EntityName}",
      description: "Describe what this module covers.",
    },
  ],
  components: {
    schemas: {},
  },
  paths: {
    "/${pluralize(entityName)}": {
      get: {
        operationId: "get${EntityName}",
        summary: "Describe this route",
        description: "Plain-language description of what this route does and when you'd call it.",
        tags: ["${EntityName}"],
        responses: {
          "200": {
            description: "Describe the success response.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["success", "message", "data"],
                  properties: {
                    success: { type: "boolean", enum: [true] },
                    message: { type: "string" },
                    data: { type: "object" },
                  },
                },
                example: {
                  success: true,
                  message: "${EntityName}",
                  data: {},
                },
              },
            },
          },
          default: errorResponse("The request could not be completed."),
        },
      },
    },
  },
};
`;

const globalTypesTemplate = `export {}

declare global {}
`;

fs.mkdirSync(entityDir, { recursive: true });

fs.writeFileSync(path.join(entityDir, "routes.ts"), routesTemplate);
fs.writeFileSync(path.join(entityDir, "service.ts"), serviceTemplate);
fs.writeFileSync(path.join(entityDir, "controller.ts"), controllerTemplate);
fs.writeFileSync(path.join(entityDir, "dto.ts"), dtoTemplate);
fs.writeFileSync(path.join(entityDir, "docs.ts"), docsTemplate);
fs.writeFileSync(path.join(entityDir, "types.d.ts"), globalTypesTemplate);

const routesFilePath = path.join(rootDir, "src", "Routes.ts");

if (fs.existsSync(routesFilePath)) {
  let routesFile = fs.readFileSync(routesFilePath, "utf-8");

  const routeVarName = `${EntityName}Routes`;
  const routePath = pluralize(entityName);

  const importLine = `import ${routeVarName} from "./core/Modules/${EntitiesName}/v1/routes.js";`;
  const useLine = `router.use("/${routePath}", ${routeVarName});`;

  if (!routesFile.includes(importLine)) {
    const lastImportIndex = routesFile.lastIndexOf("import");
    const insertIndex = routesFile.indexOf("\n", lastImportIndex) + 1;

    routesFile =
      routesFile.slice(0, insertIndex) +
      importLine +
      "\n" +
      routesFile.slice(insertIndex);
  }

  if (!routesFile.includes(useLine)) {
    const routerUseRegex = /router\.use\([^)]*\);\s*/g;
    const matches = routesFile.match(routerUseRegex);

    if (matches && matches.length > 0) {
      // insert after last router.use
      const lastMatch = matches[matches.length - 1];
      const index = routesFile.lastIndexOf(lastMatch) + lastMatch.length;

      routesFile =
        routesFile.slice(0, index) + useLine + "\n" + routesFile.slice(index);
    } else {
      // no router.use exists, insert after Router()
      routesFile = routesFile.replace(
        /const router = Router\(\);\s*/,
        `const router = Router();\n\n${useLine}\n`,
      );
    }
  }

  fs.writeFileSync(routesFilePath, routesFile);
  console.log("🧩 Routes.ts updated");
} else {
  console.warn("⚠️ src/Routes.ts not found. Skipped route registration.");
}

const registryFilePath = path.join(rootDir, "src", "docs", "registry.ts");

if (fs.existsSync(registryFilePath)) {
  let registryFile = fs.readFileSync(registryFilePath, "utf-8");

  const docVarName = `${entityName}OpenApiDoc`;
  const importLine = `import { ${docVarName} } from "../core/Modules/${EntitiesName}/v1/docs.js";`;

  if (!registryFile.includes(importLine)) {
    const lastImportIndex = registryFile.lastIndexOf("import");
    const insertIndex = registryFile.indexOf("\n", lastImportIndex) + 1;

    registryFile =
      registryFile.slice(0, insertIndex) +
      importLine +
      "\n" +
      registryFile.slice(insertIndex);
  }

  if (!registryFile.includes(docVarName + "]") && !registryFile.includes(docVarName + ",")) {
    registryFile = registryFile.replace(
      /(export const openApiDocs: OpenApiDocFragment\[\] = \[)([^\]]*)(\])/,
      (_match, open, inner, close) => {
        const trimmedInner = inner.trim();
        const nextInner =
          trimmedInner.length > 0 ? `${trimmedInner}, ${docVarName}` : docVarName;

        return `${open}${nextInner}${close}`;
      },
    );
  }

  fs.writeFileSync(registryFilePath, registryFile);
  console.log("📘 src/docs/registry.ts updated");
} else {
  console.warn("⚠️ src/docs/registry.ts not found. Skipped docs registration.");
}

console.log(`✅ Module "${EntitiesName}" created.`);
console.log(`📁 Location: ${entityDir}`);