import torch,torch.nn as nn,torch.nn.functional as F,timm
from safetensors.torch import load_file
def stamm(**k):
    m=timm.create_model('mobilenetv4_conv_small',pretrained=False,**k);sd=load_file('tm/model.safetensors');r=m.load_state_dict({a:b for a,b in sd.items() if a in m.state_dict() and b.shape==m.state_dict()[a].shape},strict=False);print('fehlen',len(r.missing_keys));return m
class Namen(nn.Module):
    """Ausschnitt 112x112 (0..1) + log(Kantenlänge mm) -> Teilform, Farbe"""
    def __init__(s,nk,nf,laden=True):
        super().__init__();s.b=stamm(num_classes=0,global_pool='avg') if laden else timm.create_model('mobilenetv4_conv_small',num_classes=0,global_pool='avg')
        s.m=nn.Sequential(nn.Linear(1,32),nn.Hardswish(),nn.Linear(32,64));s.d=nn.Dropout(.15);s.k=nn.Linear(1280+64,nk);s.f=nn.Linear(1280+64,nf)
        s.register_buffer('mu',torch.tensor([.485,.456,.406]).view(1,3,1,1));s.register_buffer('sd',torch.tensor([.229,.224,.225]).view(1,3,1,1))
    def forward(s,x,g):
        h=torch.cat([s.b((x-s.mu)/s.sd),s.m(torch.log(g.clamp(min=1)).view(-1,1)-3.4)],1);h=s.d(h);return s.k(h),s.f(h)
def cb(a,b):return nn.Sequential(nn.Conv2d(a,a,3,padding=1,groups=a,bias=False),nn.BatchNorm2d(a),nn.Conv2d(a,b,1,bias=False),nn.BatchNorm2d(b),nn.Hardswish())
class Finder(nn.Module):
    """Boden 320x320 bei 1.6 px/mm -> 2 Karten 160x160: Teil, Teilkern"""
    def __init__(s):
        super().__init__();s.b=stamm(features_only=True);c=s.b.feature_info.channels();print(c);s.l=nn.ModuleList([nn.Conv2d(a,48,1) for a in c]);s.u=nn.ModuleList([cb(48,48) for _ in c]);s.o=nn.Sequential(cb(48,32),nn.Conv2d(32,2,1))
        s.register_buffer('mu',torch.tensor([.485,.456,.406]).view(1,3,1,1));s.register_buffer('sd',torch.tensor([.229,.224,.225]).view(1,3,1,1))
    def forward(s,x):
        f=[l(a) for l,a in zip(s.l,s.b((x-s.mu)/s.sd))];h=s.u[-1](f[-1])
        for i in range(len(f)-2,-1,-1):h=s.u[i](f[i]+F.interpolate(h,scale_factor=2.,mode='nearest'))
        return s.o(h)
