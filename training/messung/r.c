#include <math.h>
#include <string.h>
// orthografisch von oben: Tiefe + Normalen-ID je Pixel
void raster(const float*v,int nt,int N,float px,float cx,float cy,float*D,float*Nx,float*Ny){
 for(int i=0;i<N*N;i++){D[i]=-1e9;Nx[i]=Ny[i]=0;}
 for(int t=0;t<nt;t++,v+=9){float ax=(v[0]-cx)/px+N/2.f,ay=(v[1]-cy)/px+N/2.f,bx=(v[3]-cx)/px+N/2.f,by=(v[4]-cy)/px+N/2.f,qx=(v[6]-cx)/px+N/2.f,qy=(v[7]-cy)/px+N/2.f;
  float ar=(bx-ax)*(qy-ay)-(by-ay)*(qx-ax);if(fabsf(ar)<1e-6)continue;
  float ux=v[3]-v[0],uy=v[4]-v[1],uz=v[5]-v[2],wx=v[6]-v[0],wy=v[7]-v[1],wz=v[8]-v[2];float nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=sqrtf(nx*nx+ny*ny+nz*nz)+1e-12f;if(nz<0)l=-l;nx/=l;ny/=l;
  int x0=fmaxf(0,floorf(fminf(ax,fminf(bx,qx)))),x1=fminf(N-1,ceilf(fmaxf(ax,fmaxf(bx,qx)))),y0=fmaxf(0,floorf(fminf(ay,fminf(by,qy)))),y1=fminf(N-1,ceilf(fmaxf(ay,fmaxf(by,qy))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float X=x+.5f,Y=y+.5f;float a=((bx-X)*(qy-Y)-(by-Y)*(qx-X))/ar,b=((qx-X)*(ay-Y)-(qy-Y)*(ax-X))/ar,c=1-a-b;if(a<-1e-4||b<-1e-4||c<-1e-4)continue;
   float z=a*v[2]+b*v[5]+c*v[8];int i=y*N+x;if(z>D[i]){D[i]=z;Nx[i]=nx;Ny[i]=ny;}}}
}
