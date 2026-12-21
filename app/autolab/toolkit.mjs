// Tool checkouts are persistent learning records. Opening the drawer does not
// award credit. Free Lab runs the same fixtures without changing this record.
export const equipment={
 light:{name:'Flashlight',chapter:1,lesson:'Sweep the bay',description:'Inspect two parts without touching the engine.'},
 meter:{name:'Multimeter',chapter:2,lesson:'Measure DC voltage',description:'Compare battery voltage with the alternator running.'},
 socket:{name:'Socket ratchet',chapter:2,lesson:'Break a clamp loose',description:'Fit a socket, choose direction and swing the handle.'},
 torque:{name:'Torque wrench',chapter:2,lesson:'Stop at the click',description:'Set the training torque and release at the click.'},
}
export const trained=(s,id)=>Object.hasOwn(equipment,id)&&s.toolSkills?.[id]===true
export function earn(s,id){
 if(!Object.hasOwn(equipment,id)||trained(s,id))return false
 s.toolSkills={...s.toolSkills,[id]:true}
 return true
}
export const benchOrders=['air','cabin','terminal','battery']
export function requiredPractice(s,mode){
 const needed= mode==='Learn'?s.learning?.index===2?['light','meter']:['light']:
 mode==='Repair'&&['terminal','battery'].includes(s.service?.job)?['light','meter','socket','torque']:
 mode==='Repair'&&benchOrders.includes(s.service?.job)?['light']:[]
 return needed.find(id=>!trained(s,id))
}
export function fixture(step){
 if(!step?.id)return null
 const size=step.id==='batteryClamp'?13:10
 if(step.tool==='Flashlight')return {id:'light',part:step.id}
 if(step.tool==='Torque wrench')return {id:'torque',size,target:size===13?12:6}
 if(step.tool?.endsWith('mm ratchet'))return {id:'socket',size:parseInt(step.tool,10)}
 return null
}
