// Fictional visual casting, independent of the source dialogue and the selected role.
// Same-gender characters reuse the two original anime illustrations.
export const SCENE_CAST = {
  'cha-chaan-teng': {'侍应':'male','顾客':'female'},
  mtr: {'游客':'male','街坊':'female'},
  'star-ferry': {'游客':'female','本地朋友':'male'},
  clothes: {'顾客':'male','店员':'female'},
  greetings: {David:'male','陈小姐':'female'},
  'weekend-plans': {Jason:'male',Kitty:'female'},
  'birthday-dinner-plans': {'嘉嘉':'female','阿聪':'male'},
  'first-day-intro': {'经理':'female','新同事':'male'},
  'flat-viewing': {'经纪':'male','租客':'female'},
  doctor: {'医生':'female','病人':'male'}
};

export function sceneAvatar(lessonId,speaker) {
  const gender=SCENE_CAST[lessonId]?.[speaker];
  return gender?`./images/avatars/${gender}.webp`:null;
}
