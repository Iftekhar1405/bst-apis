import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { StatesData } from "../../common/constants/states";


@Controller("")
@ApiTags("app")
export class AppController {
    constructor(
    ) { }

    @Get()
    async get() {
        return {
            ok: true,
            access: false,
            working: true,
            app: "mts-apis"
        }
    }

    @Get("states")
    async getStatesAndDistricts() {
        return StatesData
    }
}
