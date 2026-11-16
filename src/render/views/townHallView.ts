import { Group } from 'three';
import { BUILDING_DEFS } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import type { Building } from '../../sim/types';
import { getPlayer, type World } from '../../sim/world';
import type { TownHallModel, TownHallVariant } from '../catalog/townHalls';
import type { BuildingFrame, BuildingView } from './constructionView';
import { SelectionRing } from './selectionRing';

export class TownHallView implements BuildingView {
  readonly root = new Group();
  /** Raycast target; carries `userData.entityId`. */
  readonly pickTarget: Group;
  private readonly model: TownHallModel;
  private readonly ring: SelectionRing;

  constructor(building: Building, world: World, variant: TownHallVariant, teamColor: number) {
    this.model = variant.build(teamColor);
    this.pickTarget = this.model.root;
    this.pickTarget.userData['entityId'] = building.id;
    this.pickTarget.userData['pickKind'] = 'building';
    this.ring = new SelectionRing(BUILDING_DEFS[building.kind].radius + 1.3, teamColor);
    this.root.add(this.model.root, this.ring.root);
    const { x, z } = building.pos;
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);
  }

  update(building: Building, world: World, f: BuildingFrame): void {
    this.model.setWoodStock(getPlayer(world, building.owner).stockpile.wood);
    this.ring.update(f.ring, f.time);
  }
}
