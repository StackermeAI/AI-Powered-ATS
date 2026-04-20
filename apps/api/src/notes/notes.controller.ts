import { Body, Controller, Get, Post, Query } from "@nestjs/common";

import { ORGANIZATION_MEMBER_ROLES } from "../auth/role.constants";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { OrganizationAccess } from "../common/decorators/organization-access.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CreateNoteDto } from "./dto/create-note.dto";
import { ListNotesDto } from "./dto/list-notes.dto";
import { NotesService } from "./notes.service";

@Roles(...ORGANIZATION_MEMBER_ROLES)
@OrganizationAccess()
@Controller("notes")
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  listNotes(@CurrentUser() currentUser: AuthenticatedUser, @Query() listNotesDto: ListNotesDto) {
    return this.notesService.listNotes(currentUser, listNotesDto);
  }

  @Post()
  createNote(@CurrentUser() currentUser: AuthenticatedUser, @Body() createNoteDto: CreateNoteDto) {
    return this.notesService.createNote(currentUser, createNoteDto);
  }
}
