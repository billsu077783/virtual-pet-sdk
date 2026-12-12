import {FMC162_COMMANDS} from '../../packages/pet-core/src/fmc/fmc162-command-contract.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
export function nativeCommandSources(){
 const kt='package com.virtualpet.flutter_native\n\n// Generated from fmc162-command-contract.mjs.\ninternal object PetCommands {\n    fun resolve(name:String,value:Double,real:Boolean):Int? {\n        if(!value.isFinite())return null\n        return when(name){\n'+FMC162_COMMANDS.map(r=>'            "'+r.name+'" -> if('+ (r.synthetic?'true':'real')+' && value >= '+r.min+'.0 && value <= '+r.max+'.0) '+r.op+' else null').join('\n')+'\n            else -> null\n        }\n    }\n}\n';
 const h='#pragma once\n#import <Foundation/Foundation.h>\n#include <cmath>\n// Generated from fmc162-command-contract.mjs.\nstatic inline int resolvePetCommand(NSString* name,double value,bool real){\n if(!std::isfinite(value))return -1;\n'+FMC162_COMMANDS.map(r=>' if([name isEqualToString:@"'+r.name+'"])return ('+(r.synthetic?'true':'real')+'&&value>='+r.min+'&&value<='+r.max+')?'+r.op+':-1;').join('\n')+'\n return -1;\n}\n';
 return {kt,h};
}
export async function stageNativeCommands(plugin){
 const {kt,h}=nativeCommandSources();
 for(const [path,source] of [[join(plugin,'android/src/main/kotlin/com/virtualpet/flutter_native/PetCommands.kt'),kt],[join(plugin,'ios/Classes/PetCommands.hpp'),h]]){await mkdir(dirname(path),{recursive:true});await writeFile(path,source);}
}
