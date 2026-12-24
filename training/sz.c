#include <math.h>
#include <string.h>
#include <stdlib.h>
/* Szene von oben, auf den Boden entzerrt: (x,y,z)->(x+z*sx, y+z*sy). Sichttiefe = z. */
static void ras(const float*v,const int*tc,int nt,int pid,int W,float px,float sx,float sy,float*D,float*NN,int*I,short*Cc){
 for(int t=0;t<nt;t++,v+=9){float X[3],Y[3];for(int k=0;k<3;k++){X[k]=(v[k*3]+v[k*3+2]*sx)/px;Y[k]=(v[k*3+1]+v[k*3+2]*sy)/px;}
  float ar=(X[1]-X[0])*(Y[2]-Y[0])-(Y[1]-Y[0])*(X[2]-X[0]);if(fabsf(ar)<1e-7)continue;
  float nx=0,ny=0,nz=1;if(NN){float a=v[3]-v[0],b=v[4]-v[1],c=v[5]-v[2],d=v[6]-v[0],e=v[7]-v[1],f=v[8]-v[2];nx=b*f-c*e;ny=c*d-a*f;nz=a*e-b*d;float l=sqrtf(nx*nx+ny*ny+nz*nz)+1e-12f;
   if(nz-sx*nx*1.f-sy*ny*1.f<0)l=-l;nx/=l;ny/=l;nz/=l;}
  int x0=fmaxf(0,floorf(fminf(X[0],fminf(X[1],X[2]))-.5f)),x1=fminf(W-1,ceilf(fmaxf(X[0],fmaxf(X[1],X[2])))),y0=fmaxf(0,floorf(fminf(Y[0],fminf(Y[1],Y[2]))-.5f)),y1=fminf(W-1,ceilf(fmaxf(Y[0],fmaxf(Y[1],Y[2]))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float P=x+.5f,Q=y+.5f,a=((X[1]-P)*(Y[2]-Q)-(Y[1]-Q)*(X[2]-P))/ar,b=((X[2]-P)*(Y[0]-Q)-(Y[2]-Q)*(X[0]-P))/ar,c=1-a-b;if(a<-1e-4f||b<-1e-4f||c<-1e-4f)continue;
   float z=a*v[2]+b*v[5]+c*v[8];int i=y*W+x;if(z>D[i]){D[i]=z;if(NN){NN[i*3]=nx;NN[i*3+1]=ny;NN[i*3+2]=nz;I[i]=pid;Cc[i]=tc[t];}}}}
}
/* tri: alle Dreiecke in Weltkoordinaten, off[p]..off[p+1] Teil p. Licht aus Richtung (lx,ly,1). vis: 1 hell, 0 Schatten */
void szene(const float*tri,const int*tc,const int*off,int np,int W,float px,float sx,float sy,float lx,float ly,float*D,float*NN,int*I,short*Cc,float*vis){
 int n=W*W;for(int i=0;i<n;i++){D[i]=0;I[i]=-1;NN[i*3]=NN[i*3+1]=0;NN[i*3+2]=1;Cc[i]=16;}
 float*L=malloc(n*4);for(int i=0;i<n;i++)L[i]=-1e9f;
 for(int p=0;p<np;p++){ras(tri+9*(long)off[p],tc+off[p],off[p+1]-off[p],p,W,px,sx,sy,D,NN,I,Cc);ras(tri+9*(long)off[p],tc,off[p+1]-off[p],p,W,px,-lx,-ly,L,0,0,0);}
 for(int y=0;y<W;y++)for(int x=0;x<W;x++){int i=y*W+x;float z=D[i],X=(x+.5f)*px-z*sx,Y=(y+.5f)*px-z*sy;int u=floorf((X-z*lx)/px),w=floorf((Y-z*ly)/px);
  vis[i]=(u<0||w<0||u>=W||w>=W)?1:(L[w*W+u]<=z+.45f);}
 free(L);
}
