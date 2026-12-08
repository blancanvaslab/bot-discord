import {REST,Routes} from 'discord.js';
import {commands} from '../src/commands.js';
for(const key of ['DISCORD_TOKEN','DISCORD_CLIENT_ID','DISCORD_GUILD_ID']) if(!process.env[key]) throw new Error(`Isi ${key} di .env terlebih dahulu.`);
const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
// Upsert each command; do not delete commands belonging to previous implementations.
for(const command of commands) await rest.post(Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID,process.env.DISCORD_GUILD_ID),{body:command.toJSON()});
console.log(`${commands.length} slash commands TRPD berhasil didaftarkan.`);
