import { INestApplication, RequestMethod } from "@nestjs/common";
import { ContextIdFactory, NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { json, urlencoded } from "express";
import helmet from "helmet";
import { ApplicationModule } from "./modules/app.module";
import { CommonModule, LogInterceptor } from "./modules/common";
import { SessionContextIdStrategy } from "./session-contextid-strategy";


const API_DEFAULT_PORT = 5444;
const API_DEFAULT_PREFIX = "";

const SWAGGER_TITLE = "MTS APIs";
const SWAGGER_DESCRIPTION = "API";
const SWAGGER_PREFIX = "/apis";

function createSwagger(app: INestApplication) {
    const version = require("../package.json").version || "";

    const options = new DocumentBuilder()
        .setTitle(SWAGGER_TITLE)
        .setDescription(
            require("../package.json").description || SWAGGER_DESCRIPTION
        )
        .setVersion(version)
        .addBearerAuth()
        .build();

    const document = SwaggerModule.createDocument(app, options);
    SwaggerModule.setup(SWAGGER_PREFIX, app, document);
}

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create<NestExpressApplication>(ApplicationModule);

    app.setGlobalPrefix(process.env.API_PREFIX || API_DEFAULT_PREFIX, {
        exclude: [{
            path: "",
            method: RequestMethod.GET,
        }]
    });

    if (!process.env.SWAGGER_ENABLE || process.env.SWAGGER_ENABLE === "1") {
        console.log("swagger enabled");
        createSwagger(app);
    }

    app.use(json({ limit: "50mb" }));
    app.use(urlencoded({ extended: true, limit: "50mb" }));
    app.use(helmet());

    app.enableCors({
        origin: "*",
    });

    ContextIdFactory.apply(new SessionContextIdStrategy());
    const logInterceptor = app.select(CommonModule).get(LogInterceptor);
    app.useGlobalInterceptors(logInterceptor);





    await app.listen(process.env.API_PORT || API_DEFAULT_PORT).then(() => {
        console.log("");
        console.log("✓ BST API Server started at : " + (process.env.API_PORT || API_DEFAULT_PORT));
        console.log("✓ Bull Board dashboard available at /admin/queues");
        console.log("");
    });
}

bootstrap().catch((err) => {
    console.error(err);
    process.exit(1);
});
