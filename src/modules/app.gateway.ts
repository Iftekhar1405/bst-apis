// import {
//     OnGatewayConnection, OnGatewayDisconnect,
//     MessageBody,
//     ConnectedSocket,
//     SubscribeMessage, OnGatewayInit, WebSocketGateway, WebSocketServer
// } from "@nestjs/websockets";
// import { filter, findIndex } from "lodash";
// import { Server, Socket } from 'socket.io';

// interface ISocketClient {
//     id: string;
//     client: Socket,
//     branch: string
// }


// @WebSocketGateway({
//     cors: {
//         origin: true,
//         credentials: true,
//     },
//     transports: ['websocket'],
//     pingTimeout: 60000,
//     pingInterval: 10000,
// })
// export class AppGateway implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit {
//     @WebSocketServer()
//     server: Server;
//     connectedClients = [] as ISocketClient[]

//     constructor(
//     ) {
//     }

//     afterInit(server: any) {
//         // console.log("init socket server")
//     }
//     handleDisconnect(client: any) {
//         const indexC = findIndex(this.connectedClients, (cc: ISocketClient) => cc.id === client.id)
//         if (indexC !== -1) {
//             const finalClients = filter(this.connectedClients, (c, i) => i !== indexC)
//             this.connectedClients = finalClients
//         }
//     }

//     handleConnection(client: Socket, ...args: any[]) {
//         // const cc = {
//         //     id: client.id,
//         //     connected: client.connected,
//         //     address: client.conn.remoteAddress,
//         //     url: client.request.url,
//         // }
//         this.connectedClients = [...this.connectedClients, { id: client.id, client, branch: "" }]
//         client.emit("message", { status: "connected", base: 'http://localhost:5713' })
//     }

// }