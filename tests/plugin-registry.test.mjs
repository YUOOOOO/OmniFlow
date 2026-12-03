import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerPlugin,getPlugin,getPluginCard } from '../src/core/plugins/registry.ts'
const card={id:'note',title:'Note',width:420,height:320,component:{},initialData:()=>({text:''}),read:data=>String(data.text || '')}
test('register a multi-instance type without sharing initial state',()=>{registerPlugin({id:'test.notes',name:'Notes',version:'1.0.0',sdkVersion:1,cards:[card]});const definition=getPluginCard('test.notes','note');assert.ok(definition);assert.notEqual(definition.singleton,true);const a=definition.initialData(),b=definition.initialData();a.text='changed';assert.equal(b.text,'')})
test('duplicate plugin registration is rejected',()=>assert.throws(()=>registerPlugin({id:'test.notes',name:'Notes',version:'1',sdkVersion:1,cards:[card]})))
test('invalid SDK and duplicate contribution IDs are rejected before registration',()=>{assert.throws(()=>registerPlugin({id:'test.invalid',name:'Invalid',version:'1',sdkVersion:2,cards:[]}));assert.equal(getPlugin('test.invalid'),undefined);assert.throws(()=>registerPlugin({id:'test.duplicates',name:'Duplicate',version:'1',sdkVersion:1,cards:[card,card]}));assert.equal(getPlugin('test.duplicates'),undefined)})
test('path-like IDs and invalid dimensions are rejected',()=>{assert.throws(()=>registerPlugin({id:'../escape',name:'Bad',version:'1',sdkVersion:1,cards:[]}));assert.throws(()=>registerPlugin({id:'test.dimensions',name:'Bad',version:'1',sdkVersion:1,cards:[{...card,width:Infinity}]}))})
