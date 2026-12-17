pupils = [["Ava", "7B", 82], ["Ben", "7A", 64], ["Cai", "7B", 71], ["Dee", "7A", 90]]
form = input("Which form? ").upper()
# start
for pupil in pupils:
    if pupil[1] == form:
        print(pupil[0] + " scored " + str(pupil[2]))
    if pupil[0] == form: #distractor
        print(pupil[0] + " scored " + pupil[2]) #distractor
# end
