export type ChoicePlacement='top'|'bottom';

export type ChoiceBox={
 placement:ChoicePlacement;
 left:number;
 width:number;
 top?:number;
 bottom?:number;
 maxHeight:number;
};

export function choiceMenuBox(
 rect:{top:number;bottom:number;left:number;width:number},
 viewport:{width:number;height:number},
 menuHeight=240,
):ChoiceBox{
 const spaceBelow=viewport.height-rect.bottom;
 const spaceAbove=rect.top;
 const needed=Math.min(220,menuHeight);
 const placement:ChoicePlacement=spaceBelow<needed&&spaceAbove>spaceBelow?'top':'bottom';
 const width=Math.min(Math.max(rect.width,148),Math.min(360,viewport.width*0.85));
 let left=rect.left;
 if(left+width>viewport.width-8)left=Math.max(8,viewport.width-width-8);
 if(left<8)left=8;
 const available=placement==='top'?Math.max(96,spaceAbove-12):Math.max(96,spaceBelow-12);
 const maxHeight=Math.min(menuHeight,available);
 if(placement==='top')return {placement,left,width,bottom:viewport.height-rect.top+4,maxHeight};
 return {placement,left,width,top:rect.bottom+4,maxHeight};
}
