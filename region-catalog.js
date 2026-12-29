/* Internal service IDs, NOT official administrative codes.
 * Yongin is live. Entries with ready:false are listed as 「준비 중」 and must not show any data.
 */
(function(root){
var entries=[
 {code:'hyoja:yongin',name:'경기도 용인시',parentCode:null,gu:''},
 {code:'hyoja:yongin:cheoin',name:'경기도 용인시 처인구',parentCode:'hyoja:yongin',gu:'처인구'},
 {code:'hyoja:yongin:giheung',name:'경기도 용인시 기흥구',parentCode:'hyoja:yongin',gu:'기흥구'},
 {code:'hyoja:yongin:suji',name:'경기도 용인시 수지구',parentCode:'hyoja:yongin',gu:'수지구'},
 /* [12-29 대표 결정] 1차 확장 묶음 — 공식 자료 검증 전이라 ready:false(화면에는 「준비 중」, 정보 표시 안 함) */
 {code:'hyoja:suwon',name:'경기도 수원시',parentCode:null,gu:'',ready:false},
 {code:'hyoja:suwon:jangan',name:'경기도 수원시 장안구',parentCode:'hyoja:suwon',gu:'장안구',ready:false},
 {code:'hyoja:suwon:gwonseon',name:'경기도 수원시 권선구',parentCode:'hyoja:suwon',gu:'권선구',ready:false},
 {code:'hyoja:suwon:paldal',name:'경기도 수원시 팔달구',parentCode:'hyoja:suwon',gu:'팔달구',ready:false},
 {code:'hyoja:suwon:yeongtong',name:'경기도 수원시 영통구',parentCode:'hyoja:suwon',gu:'영통구',ready:false},
 {code:'hyoja:seongnam',name:'경기도 성남시',parentCode:null,gu:'',ready:false},
 {code:'hyoja:seongnam:sujeong',name:'경기도 성남시 수정구',parentCode:'hyoja:seongnam',gu:'수정구',ready:false},
 {code:'hyoja:seongnam:jungwon',name:'경기도 성남시 중원구',parentCode:'hyoja:seongnam',gu:'중원구',ready:false},
 {code:'hyoja:seongnam:bundang',name:'경기도 성남시 분당구',parentCode:'hyoja:seongnam',gu:'분당구',ready:false},
 {code:'hyoja:anyang',name:'경기도 안양시',parentCode:null,gu:'',ready:false},
 {code:'hyoja:anyang:manan',name:'경기도 안양시 만안구',parentCode:'hyoja:anyang',gu:'만안구',ready:false},
 {code:'hyoja:anyang:dongan',name:'경기도 안양시 동안구',parentCode:'hyoja:anyang',gu:'동안구',ready:false}
];
if(typeof module!=='undefined'&&module.exports)module.exports=entries;
if(root)root.hjRegionCatalog=entries;
})(typeof window==='undefined'?null:window);
