import dotenv from "dotenv"; // see https://github.com/motdotla/dotenv#how-do-i-use-dotenv-with-import
dotenv.config();

export const QUEUES = {
    MAIN_QUEUE: process.env.QUEUE_ID + "MAIN",   
}
