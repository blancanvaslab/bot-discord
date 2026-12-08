import {SlashCommandBuilder,PermissionFlagsBits} from 'discord.js';
const simple={ping:'Periksa koneksi bot',help:'Panduan TRPD Music',queue:'Lihat antrean',pause:'Jeda musik',resume:'Lanjutkan musik',skip:'Lewati lagu',stop:'Hentikan dan kosongkan antrean',leave:'Keluar voice channel',nowplaying:'Lagu yang sedang diputar',testaudio:'Putar nada uji TRPD selama 8 detik'};
export const commands=Object.entries(simple).map(([name,description])=>new SlashCommandBuilder().setName(name).setDescription(description));
for(const [name,description] of Object.entries({play:'Putar judul atau link lagu',search:'Cari judul lagu',artist:'Cari lagu dari musisi'})) commands.push(new SlashCommandBuilder().setName(name).setDescription(description).addStringOption(o=>o.setName('query').setDescription('Judul, artis, atau link lagu').setRequired(true).setMaxLength(500)));

commands.push(new SlashCommandBuilder().setName('testvercel').setDescription('Admin: tes sekali play dan stop di Three Little Birds').setDefaultMemberPermissions(PermissionFlagsBits.Administrator));
