import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeCard, cardsOverlap } from '../src/core/surfaces/placement.ts'
const base={x:0,y:0,width:460,height:720}
test('empty canvas preserves requested position',()=>assert.deepEqual(placeCard(base,[]),base))
test('overlapping card is placed with a gap',()=>assert.equal(cardsOverlap(placeCard(base,[base]),base),false))
test('saved position remains unchanged while free',()=>{const saved={...base,x:900};assert.deepEqual(placeCard(saved,[base]),saved)})
test('placement avoids both generic panels and other surface sizes',()=>{const obstacles=[base,{x:484,y:0,width:720,height:590},{x:-600,y:80,width:500,height:400}];const result=placeCard(base,obstacles);assert.equal(obstacles.some(r=>cardsOverlap(result,r)),false)})
